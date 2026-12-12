import type { Spec } from '@json-render/core';
import { existsSync } from 'node:fs';
import * as timers from 'node:timers';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { expect, onTestFinished, test } from 'vitest';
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
  const { page, step } = await renderForm(spec);
  const checkboxes = page.getByRole('checkbox');
  await checkboxes.nth(2).waitFor();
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
        await target.click();
      });
    await click('Done');
    for (const [label, selector] of [
      ['Title', 'input[name=title]'],
      ['Notes', 'textarea[name=notes]'],
    ] as const) {
      await click(label);
      await step(`check ${label} ${pass}`, async () => {
        const field = page.locator(selector).nth(1);
        expect(
          await field.evaluate((el: HTMLInputElement | HTMLTextAreaElement) => ({
            focused: el.matches(':focus'),
            value: el.value,
          })),
        ).toEqual({ focused: true, value: todos[1]!.id });
      });
    }
    todos[1]!.done = true;
    await step(`check Done and saved todos ${pass}`, async () => {
      expect(
        await checkboxes.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-checked'))),
      ).toEqual(todos.map((todo) => String(todo.done)));
      const { snapshot, saved } = await page.evaluate(() => ({
        snapshot: form.store.getSnapshot(),
        saved: form.saved(),
      }));
      expect(snapshot).toEqual({ todos });
      expect(JSON.parse(saved)).toEqual({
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

async function renderForm(spec: Spec) {
  const deadline = performance.now() + 16000;
  const stepTimeout = (limit = 6000) =>
    Math.max(1, Math.min(limit, Math.ceil(deadline - performance.now())));
  const step = <T>(name: string, run: () => Promise<T>) => timed(name, stepTimeout(), run);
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
    ...(!existsSync('/opt/google/chrome/chrome') && existsSync('/usr/bin/chromium')
      ? { executablePath: '/usr/bin/chromium' }
      : { channel: 'chrome' }),
    timeout: stepTimeout(10000),
  });
  onTestFinished(() => timed('close browser', 3000, () => browser.close()));
  const page = await step('create browser page', () =>
    browser.newPage({ viewport: { width: 1280, height: 1600 } }),
  );
  await step('mount form', async () => {
    await page.setContent(`
      <main><template shadowrootmode="open"></template></main>
      <aside><template shadowrootmode="open"><div></div></template></aside>
    `);
    await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
    await page.evaluate((spec) => {
      Object.assign(window, { form: fixture.mount(spec) });
    }, spec);
    await page.locator('button').first().waitFor();
  });
  page.setDefaultTimeout(3000);
  return { page, step };
}

function field(type: string, validateOn?: string) {
  const toggle = type === 'Checkbox' || type === 'Switch';
  return {
    type,
    props: {
      label: type,
      name: type,
      ...(toggle
        ? { checked: { $bindItem: type } }
        : { value: { $bindItem: type }, options: ['One', 'Two'] }),
      checks: [{ type: 'present', message: type + ' required' }],
      ...(validateOn && { validateOn }),
    },
    on: { change: { action: 'changed' } },
  };
}

async function renderFields(...types: string[]) {
  const row = Object.fromEntries(types.map((type) => [type, null]));
  const { page } = await renderForm({
    root: 'list',
    state: { rows: [{ ...row }, { ...row }] },
    elements: {
      list: { type: 'Stack', props: {}, repeat: { statePath: '/rows' }, children: types },
      ...Object.fromEntries(types.map((type) => [type, field(type, 'blur')])),
    },
  });
  return { page, events: () => page.evaluate(() => form.events) };
}

test('bound toggles validate only their own row on blur', async () => {
  const { page, events } = await renderFields('Checkbox', 'Switch');
  for (const [index, role] of (['checkbox', 'switch'] as const).entries()) {
    const toggle = page.getByRole(role).nth(1);
    const error = page.getByText(/required/);
    await toggle.focus();
    await toggle.blur();
    await error.waitFor();
    expect(await toggle.evaluate((el) => el.parentElement?.parentElement?.textContent)).toContain(
      'required',
    );
    expect(await events()).toMatchObject({ writes: index, changes: index });
    await toggle.click();
    expect(await error.isVisible()).toBe(true);
    await toggle.blur();
    await error.waitFor({ state: 'hidden' });
  }
  expect(await events()).toEqual({ checked: [null, true, null, true], writes: 2, changes: 2 });
  expect(await page.evaluate(() => form.store.getSnapshot())).toEqual({
    rows: [
      { Checkbox: null, Switch: null },
      { Checkbox: true, Switch: true },
    ],
  });
}, 20000);

test('Radio validates once on leaving the group, including after correction', async () => {
  const { page, events } = await renderFields('Radio');
  const first = page.getByRole('radio').first();
  const second = page.getByRole('radio').nth(1);
  const error = page.getByText('Radio required');
  await first.focus();
  await second.focus();
  expect((await events()).checked).toEqual([]);
  await second.blur();
  await error.waitFor();
  await first.focus();
  await second.click();
  await page.locator('[role=radio]:focus[aria-checked=true]').waitFor();
  expect(await error.isVisible()).toBe(true);
  await second.blur();
  await error.waitFor({ state: 'hidden' });
  expect(await events()).toEqual({ checked: [null, 'Two'], writes: 1, changes: 1 });
}, 20000);

test('Select validates on closed blur and once per popup dismissal or selection', async () => {
  const { page, events } = await renderFields('Select');
  const trigger = page.getByRole('combobox').first();
  const error = page.getByText('Select required');
  const option = page.locator('[role=option]:focus');
  const restored = page.locator('[role=combobox]:focus[aria-expanded=false]');
  await trigger.press('Enter');
  await option.waitFor();
  await page.keyboard.press('ArrowDown');
  await page.getByRole('option', { name: 'Two' }).and(option).waitFor();
  expect((await events()).checked).toEqual([]);
  await page.keyboard.press('Escape');
  await restored.waitFor();
  await error.waitFor();
  expect((await events()).checked).toEqual([null]);
  await trigger.blur();
  expect((await events()).checked).toEqual([null, null]);
  await trigger.click();
  await option.waitFor();
  await page.mouse.move(1000, 1000, { steps: 3 });
  await page.mouse.click(1000, 1000);
  await restored.waitFor();
  expect(await events()).toEqual({ checked: [null, null, null], writes: 0, changes: 0 });
  await trigger.press('Enter');
  await option.waitFor();
  await page.getByRole('option', { name: 'Two' }).click();
  await restored.waitFor();
  await error.waitFor({ state: 'hidden' });
  expect(await events()).toEqual({ checked: [null, null, null, 'Two'], writes: 1, changes: 1 });
}, 20000);

test('default and explicit change validate immediately while submit waits', async () => {
  const { page } = await renderForm({
    root: 'list',
    state: { rows: [{ Checkbox: null, Switch: null, Radio: null, Select: null }] },
    elements: {
      list: {
        type: 'Stack',
        props: {},
        repeat: { statePath: '/rows' },
        children: ['check', 'toggle', 'radio', 'select', 'submit'],
      },
      submit: {
        type: 'Button',
        props: { label: 'Submit' },
        on: { press: { action: 'validateForm' } },
      },
      check: field('Checkbox'),
      toggle: field('Switch', 'change'),
      radio: field('Radio', 'submit'),
      select: field('Select', 'submit'),
    },
  });
  for (const role of ['checkbox', 'switch', 'radio'] as const) {
    const control = page.getByRole(role).first();
    await control.click();
    expect(await page.evaluate(() => form.events.checked)).toEqual(
      role === 'checkbox' ? [true] : [true, true],
    );
    await control.blur();
  }
  await page.getByRole('combobox').press('Enter');
  await page.locator('[role=option]:focus').waitFor();
  await page.keyboard.press('Enter');
  await page.locator('[role=combobox]:focus[aria-expanded=false]').waitFor();
  await page.getByRole('combobox').blur();
  expect(await page.evaluate(() => form.events)).toEqual({
    checked: [true, true],
    writes: 4,
    changes: 4,
  });
  await page.getByRole('button', { name: 'Submit' }).click();
  expect(await page.evaluate(() => form.events.checked)).toEqual([
    true,
    true,
    true,
    true,
    'One',
    'One',
  ]);
}, 20000);
