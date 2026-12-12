import { existsSync } from 'node:fs';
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
  const bundle = await build({
    entryPoints: ['src/catalog/labels.fixture.tsx'],
    bundle: true,
    write: false,
    globalName: 'fixture',
    minify: true,
  });
  const browser = await chromium.launch(
    existsSync('/usr/bin/chromium')
      ? { executablePath: '/usr/bin/chromium' }
      : { channel: 'chrome' },
  );
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
    await page.evaluate((spec) => {
      Object.assign(window, { form: fixture.mount(spec) });
    }, spec);
    const controls = page.locator('button, input:not([type=hidden]), textarea');
    const labels = ['Done', 'Title', 'Notes', 'Active', 'High', 'Low', 'Country', 'Due', 'Color'];
    const ids = () => controls.evaluateAll((nodes) => nodes.map((node) => node.id));
    await page.getByText('Done', { exact: true }).first().waitFor();
    const initialIds = await ids();
    expect(new Set(initialIds).size).toBe(labels.length * todos.length);
    expect(initialIds).not.toContain('');
    async function checkSecondTodo() {
      await page.getByText('Done', { exact: true }).nth(1).click();
      for (const [label, selector] of [
        ['Title', 'input[name=title]'],
        ['Notes', 'textarea[name=notes]'],
      ] as const) {
        await page.getByText(label, { exact: true }).nth(1).click();
        const field = page.locator(selector).nth(1);
        expect(await field.evaluate((el) => el.matches(':focus'))).toBe(true);
        expect(await field.inputValue()).toBe(todos[1]!.id);
      }
      todos[1]!.done = true;
      expect(
        await page
          .getByRole('checkbox')
          .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-checked'))),
      ).toEqual(todos.map((todo) => String(todo.done)));
      expect(await page.evaluate(() => form.store.getSnapshot())).toEqual({ todos });
      expect(JSON.parse(await page.evaluate(() => form.saved()))).toEqual({
        ...spec,
        state: { todos },
      });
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
    }

    await checkSecondTodo();
    todos.shift();
    await page.evaluate((rows) => form.store.set('/todos', rows), todos);
    await expect.poll(() => page.getByRole('checkbox').count()).toBe(2);
    await checkSecondTodo();
  } finally {
    await browser.close();
  }
}, 20000);
