import { existsSync } from 'node:fs';
import * as timers from 'node:timers';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { expect, test } from 'vitest';
import type { mount } from './labels.fixture';

declare const fixture: { mount: typeof mount };
declare const form: ReturnType<typeof mount>;

test('repeated labels follow their keyed todos after removal', async () => {
  const todos = ['a', 'b', 'c'].map((id) => ({ id, title: id, notes: id, done: false }));
  const fields = {
    done: {
      type: 'Checkbox',
      props: { name: 'done', label: 'Done', checked: { $bindItem: 'done' } },
    },
    title: {
      type: 'Input',
      props: { name: 'title', label: 'Title', value: { $bindItem: 'title' } },
    },
    notes: {
      type: 'Textarea',
      props: { name: 'notes', label: 'Notes', value: { $bindItem: 'notes' } },
    },
    active: { type: 'Switch', props: { name: 'active', label: 'Active' } },
    priority: {
      type: 'Radio',
      props: { name: 'priority', label: 'Priority', options: ['High', 'Low'] },
    },
    country: { type: 'Combobox', props: { name: 'country', label: 'Country', options: ['Italy'] } },
    due: { type: 'DatePicker', props: { name: 'due', label: 'Due' } },
    color: { type: 'Select', props: { name: 'color', label: 'Color', options: ['Blue'] } },
  };
  const spec = {
    root: 'list',
    state: { todos },
    elements: {
      list: {
        type: 'Stack',
        props: {},
        repeat: { statePath: '/todos', key: 'id' },
        children: Object.keys(fields),
      },
      ...fields,
    },
  };
  const deadline = performance.now() + 16000;
  const remaining = () => Math.max(1, Math.ceil(deadline - performance.now()));
  const step = <T>(name: string, run: () => Promise<T>) =>
    timed(name, Math.min(6000, remaining()), run);
  const bundle = await step('bundle fixture', () =>
    build({
      entryPoints: ['src/catalog/labels.fixture.tsx'],
      bundle: true,
      write: false,
      globalName: 'fixture',
      minify: true,
    }),
  );
  const browser = await chromium.launch({
    ...(existsSync('/usr/bin/chromium')
      ? { executablePath: '/usr/bin/chromium' }
      : { channel: 'chrome' }),
    timeout: Math.min(6000, remaining()),
  });
  try {
    const page = await step('create browser page', () => browser.newPage());
    const checkboxes = page.getByRole('checkbox');
    await step('mount fixture and render todos', async () => {
      await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
      await page.evaluate((spec) => {
        Object.assign(window, { form: fixture.mount(spec) });
      }, spec);
      await checkboxes.nth(2).waitFor();
    });
    const controls = page.locator('button, input:not([type=hidden]), textarea');
    const labels = ['Done', 'Title', 'Notes', 'Active', 'High', 'Low', 'Country', 'Due', 'Color'];
    const ids = () => controls.evaluateAll((nodes) => nodes.map((node) => node.id));
    const initialIds = await step('read initial control IDs', ids);
    expect(initialIds).toHaveLength(labels.length * todos.length);
    expect(new Set(initialIds).size).toBe(initialIds.length);
    expect(initialIds).not.toContain('');

    async function checkSecondTodo(pass: string) {
      const click = (label: string) =>
        step(`click ${label} ${pass}`, async () => {
          const target = page.getByText(label, { exact: true }).nth(1);
          await target.waitFor();
          await target.evaluate((element: HTMLElement) => element.click());
        });
      await click('Done');
      for (const [label, selector] of [
        ['Title', 'input[name=title]'],
        ['Notes', 'textarea[name=notes]'],
      ] as const) {
        await click(label);
        await step(`check ${label} ${pass}`, async () => {
          const field = page.locator(selector).nth(1);
          expect(await field.evaluate((el) => el.matches(':focus'))).toBe(true);
          expect(await field.inputValue()).toBe(todos[1]!.id);
        });
      }
      todos[1]!.done = true;
      await step(`check Done and saved todos ${pass}`, async () => {
        expect(
          await checkboxes.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-checked'))),
        ).toEqual(todos.map((todo) => String(todo.done)));
        expect(await page.evaluate(() => form.store.getSnapshot())).toEqual({ todos });
        expect(JSON.parse(await page.evaluate(() => form.saved()))).toEqual({
          ...spec,
          state: { todos },
        });
      });
      await step(`check IDs and labels ${pass}`, async () => {
        expect(await ids()).toEqual(initialIds.slice(-labels.length * todos.length));
        expect(
          await controls.evaluateAll((nodes) =>
            nodes.map(
              (node) =>
                (node as HTMLButtonElement | HTMLInputElement | HTMLTextAreaElement).labels?.[0]
                  ?.textContent,
            ),
          ),
        ).toEqual(todos.flatMap(() => labels));
      });
    }

    await checkSecondTodo('before removal');
    todos.shift();
    await step('remove a and rerender todos', async () => {
      await page.evaluate((rows) => form.store.set('/todos', rows), todos);
      await checkboxes.nth(2).waitFor({ state: 'detached' });
      expect(await checkboxes.count()).toBe(2);
    });
    await checkSecondTodo('after removal');
  } finally {
    await timed('close browser', 3000, () => browser.close());
  }
}, 20000);

async function timed<T>(name: string, timeout: number, run: () => Promise<T>) {
  let timer: ReturnType<typeof timers.setTimeout> | undefined;
  const stalled = new Promise<never>((_, reject) => {
    timer = timers.setTimeout(
      () => reject(new Error(`${name} timed out after ${timeout}ms`)),
      timeout,
    );
  });
  try {
    return await Promise.race([run(), stalled]);
  } finally {
    timers.clearTimeout(timer);
  }
}
