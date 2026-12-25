import type { Spec } from '@json-render/core';
import { existsSync, readFileSync } from 'node:fs';
import { stdout } from 'node:process';
import * as timers from 'node:timers';
import { build } from 'esbuild';
import { type Browser, type Locator, chromium } from 'playwright-core';
import { beforeAll, expect, onTestFinished, test } from 'vitest';

declare const fixture: typeof import('./browser.fixture');
declare const form: ReturnType<typeof fixture.mount>;

const css = readFileSync(new URL('./styles/tailwind.generated.css', import.meta.url), 'utf8');

const launchTimeout = 20000;
const operationTimeout = 6000;
let browser: Browser;

beforeAll(async () => {
  const start = performance.now();
  try {
    browser = await chromium.launch({
      ...(!existsSync('/opt/google/chrome/chrome') && existsSync('/usr/bin/chromium')
        ? { executablePath: '/usr/bin/chromium' }
        : { channel: 'chrome' }),
      timeout: launchTimeout,
    });
  } finally {
    stdout.write(`Catalog browser launch took ${Math.round(performance.now() - start)}ms\n`);
  }
  return () => timed('close browser', 3000, () => browser.close());
}, launchTimeout + 5000);

async function openCatalog() {
  const deadline = performance.now() + 16000;
  const stepTimeout = () =>
    Math.max(1, Math.min(operationTimeout, Math.ceil(deadline - performance.now())));
  const step = <T>(name: string, run: () => Promise<T>) => timed(name, stepTimeout(), run);
  const bundle = await step('bundle fixture', () =>
    build({
      entryPoints: ['src/catalog/browser.fixture.tsx'],
      bundle: true,
      write: false,
      globalName: 'fixture',
      minify: true,
    }),
  );
  const page = await step('create browser page', () =>
    browser.newPage({ viewport: { width: 1280, height: 1600 } }),
  );
  onTestFinished(() => timed('close context', 3000, () => page.context().close()));
  page.setDefaultTimeout(operationTimeout);
  await step('load fixture', () => page.addScriptTag({ content: bundle.outputFiles[0]!.text }));
  return { page, step };
}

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
  const { page, step } = await openCatalog();
  const checkboxes = page.getByRole('checkbox');
  await step('mount fixture and render todos', async () => {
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

test('compiled typography follows the note and the popup interface independently', async () => {
  const { page } = await openCatalog();
  const headingStyles = [
    ['h1', 'First', '29px', '700', 'rgb(1, 0, 0)'],
    ['h2', 'Second', '26px', '600', 'rgb(0, 2, 0)'],
    ['h3', 'Third', '23px', '500', 'rgb(0, 0, 3)'],
    ['h4', 'Fourth', '21px', '400', 'rgb(4, 4, 4)'],
  ] as const;
  await page.setContent(`
      <style>
        body { font:16px/24px sans-serif; --font-interface:monospace; --font-ui-small:13px; --input-height:30px }
        article {
          font:20px/32px serif;
          --font-interface:serif;
          --font-ui-small:15px;
          --input-height:34px;
          --link-color:blue;
          --link-color-hover:red;
          --link-decoration:line-through;
          ${headingStyles
            .map(
              ([tag, font, size, weight, color]) => `
            --${tag}-size:${size};
            --${tag}-weight:${weight};
            --${tag}-font:${font};
            --${tag}-color:${color};
          `,
            )
            .join('')}
        }
        @media (max-width: 480px) {
          article { --font-ui-small:17px; --input-height:44px }
        }
      </style>
      <body>
        <article>
          <div class="json-render"></div>
        </article>
        <div class="json-render-portals"></div>
      </body>`);
  await page.evaluate((css) => {
    const sheet = fixture.styleSheet(css);
    const elements = {
      body: { type: 'Text', props: { text: 'Hello 123' } },
      lead: { type: 'Text', props: { text: 'Lead', variant: 'lead' } },
      combo: {
        type: 'Combobox',
        props: { label: 'Country', name: 'country', options: ['Italy'] },
      },
      button: { type: 'Button', props: { label: 'Save' } },
      input: { type: 'Input', props: { name: 'name', label: 'Name' } },
      select: { type: 'Select', props: { name: 'choice', label: 'Choice', options: ['One'] } },
      ...Object.fromEntries(
        ['h1', 'h2', 'h3', 'h4', null, undefined].map((level, i) => [
          'heading' + i,
          { type: 'Heading', props: { text: 'Heading ' + i, level } },
        ]),
      ),
      link: { type: 'Link', props: { label: 'Follow', href: '#target' } },
      code: { type: 'Text', props: { text: 'Code', variant: 'code' } },
    };
    const spec = {
      root: 'list',
      elements: {
        list: { type: 'Stack', props: {}, children: Object.keys(elements) },
        ...elements,
      },
    };
    const popup = document.querySelector<HTMLElement>('.json-render-portals')!;
    const note = document.querySelector<HTMLElement>('.json-render')!;
    fixture.mount(spec, popup);
    popup.shadowRoot!.adoptedStyleSheets = [sheet];
    const portals = popup.shadowRoot!.querySelector<HTMLElement>('.json-render-root')!;
    fixture.mount(spec, note, portals);
    note.shadowRoot!.adoptedStyleSheets = [sheet];
  }, css);
  const styles = (selector: string) =>
    page.locator(selector).evaluateAll((nodes) =>
      nodes.map((el) => {
        const { fontFamily, fontSize, lineHeight, height } = getComputedStyle(el);
        return { fontFamily, fontSize, lineHeight, height };
      }),
    );
  const body = () => styles('.json-render p:first-child');
  const popup = () => styles('.json-render-portals p:first-child');
  const popupFont = { fontFamily: 'monospace', fontSize: '13px', lineHeight: '24px' };
  const lead = () => styles('.json-render p:nth-child(2)');
  await expect
    .poll(body)
    .toMatchObject([{ fontFamily: 'serif', fontSize: '20px', lineHeight: '32px' }]);
  await expect.poll(popup).toMatchObject([popupFont]);
  expect((await styles('.json-render code'))[0]?.fontFamily).toMatch(/mono/i);
  expect(await lead()).toMatchObject([{ fontSize: '25px' }]);
  await page.addStyleTag({ content: 'article { font:24px/36px sans-serif }' });
  expect(await body()).toMatchObject([
    { fontFamily: 'sans-serif', fontSize: '24px', lineHeight: '36px' },
  ]);
  expect(await lead()).toMatchObject([{ fontSize: '30px' }]);
  expect(await popup()).toMatchObject([popupFont]);

  const controls = () => styles('.json-render :is(button, input:not([type=hidden]))');
  await expect
    .poll(controls)
    .toMatchObject(Array(4).fill({ fontFamily: 'sans-serif', fontSize: '15px', height: '34px' }));
  await page.setViewportSize({ width: 390, height: 800 });
  await expect
    .poll(controls)
    .toMatchObject(Array(4).fill({ fontFamily: 'sans-serif', fontSize: '17px', height: '44px' }));
  expect(
    await styles('.json-render-portals button[data-slot=button]:not([role=combobox])'),
  ).toMatchObject([{ fontFamily: 'monospace', fontSize: '13px' }]);

  await page.locator('.json-render button[role=combobox]:not([data-slot=select-trigger])').click();
  const search = page.locator('.json-render-portals [data-slot=command-input]');
  const checkSearch = async () => {
    const room = await search.evaluate((el) => {
      const style = getComputedStyle(el);
      return (
        el.clientHeight -
        parseFloat(style.paddingTop) -
        parseFloat(style.paddingBottom) -
        parseFloat(style.lineHeight)
      );
    });
    expect(room).toBeGreaterThanOrEqual(0);
  };
  expect(await styles('.json-render-portals [data-slot=command-input]')).toMatchObject([
    { fontFamily: 'monospace', fontSize: '13px' },
  ]);
  await checkSearch();
  await search.fill('Italy');
  await checkSearch();
  await search.press('Escape');

  const headings = page.locator('.json-render :is(h1,h2,h3,h4)');
  expect(
    await headings.evaluateAll((nodes) =>
      nodes.map((el) => {
        const { fontFamily, fontSize, fontWeight, color } = getComputedStyle(el);
        return [el.localName, fontFamily, fontSize, fontWeight, color];
      }),
    ),
  ).toEqual([...headingStyles, headingStyles[1], headingStyles[1]]);
  const link = page.locator('.json-render a');
  expect(await link.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('line-through');
  expect(await link.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(0, 0, 255)');
  await link.hover();
  expect(await link.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('line-through');
  await page.addStyleTag({ content: 'article { --link-decoration-hover:underline }' });
  expect(await link.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('underline');
  expect(await link.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(255, 0, 0)');
  await link.click();
  expect(page.url()).toContain('#target');
}, 20000);

test('wrapping controls grow to contain their labels at narrow widths', async () => {
  const { page } = await openCatalog();
  await page.evaluate((css) => {
    const sheet = fixture.styleSheet(css);
    fixture.mount({
      root: 'stack',
      elements: {
        stack: { type: 'Stack', props: {}, children: ['section', 'period'] },
        section: {
          type: 'Collapsible',
          props: {
            defaultOpen: true,
            title:
              'Monthly spending by category including travel, restaurants and subscriptions for the entire family',
          },
          children: ['details'],
        },
        details: { type: 'Text', props: { text: 'Details' } },
        period: {
          type: 'ButtonGroup',
          props: {
            buttons: [
              { label: 'Monthly spending by category', value: 'month' },
              { label: 'Yearly spending by category', value: 'year' },
            ],
          },
        },
      },
    });
    document.body.shadowRoot!.adoptedStyleSheets = [sheet];
  }, css);
  const buttons = page.getByRole('button');
  await expect.poll(() => buttons.count()).toBe(3);
  for (const [height, size] of [
    [30, 15],
    [44, 17],
  ] as const) {
    await page.addStyleTag({
      content: `body { --input-height:${height}px; --font-ui-small:${size}px }`,
    });
    await page.setViewportSize({ width: 1280, height: 800 });
    expect(
      await buttons.evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().height)),
    ).toEqual([height, height, height]);
    await page.setViewportSize({ width: 320, height: 800 });
    const bounds = await buttons.evaluateAll((nodes) =>
      nodes.map((el) => {
        const range = document.createRange();
        range.selectNodeContents(el.firstChild!);
        const label = range.getBoundingClientRect();
        const button = el.getBoundingClientRect();
        return { label, button };
      }),
    );
    for (const { label, button } of bounds) {
      expect.soft(button.height).toBeGreaterThan(height);
      expect.soft(label.top).toBeGreaterThanOrEqual(button.top);
      expect.soft(label.bottom).toBeLessThanOrEqual(button.bottom);
    }
    const details = await page
      .getByText('Details')
      .evaluate((el) => el.getBoundingClientRect().top);
    expect(details).toBeGreaterThanOrEqual(bounds[0]!.button.bottom);
  }
}, 20000);

async function renderForm(spec: Spec) {
  const { page } = await openCatalog();
  page.setDefaultTimeout(5000);
  await page.setContent(
    '<main></main><aside><template shadowrootmode="open"><div></div></template></aside>',
  );
  await page.evaluate((spec) => {
    const note = document.querySelector('main')!;
    const popup = document.querySelector('aside')!.shadowRoot!.querySelector('div');
    Object.assign(window, { form: fixture.mount(spec, note, popup) });
  }, spec);
  return { page };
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
      checks: [{ type: 'required', message: type + ' required' }],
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
  await page.evaluate((css) => {
    const note = document.querySelector('main')!;
    note.shadowRoot!.adoptedStyleSheets = [fixture.styleSheet(css)];
  }, css);
  await page.addStyleTag({
    content: 'main { --color-red: red; --background-modifier-border-focus: blue }',
  });
  return { page, events: () => page.evaluate(() => form.events) };
}

async function expectInvalid(control: Locator, invalid: boolean) {
  const state = await control.evaluate((el) => ({
    invalid: el.getAttribute('aria-invalid') === 'true',
    errorOutline: getComputedStyle(el).outlineColor === 'rgb(255, 0, 0)',
  }));
  expect(state).toEqual({ invalid, errorOutline: invalid });
}

test('text fields expose and clear validation errors on blur', async () => {
  const { page } = await renderFields('Input', 'Textarea');
  const fields = page.getByRole('textbox');
  expect(await fields.count()).toBe(4);
  for (const field of await fields.all()) {
    await field.focus();
    await field.blur();
    const error = page.getByText(/required/);
    await error.waitFor();
    await expectInvalid(field, true);
    await field.fill('Done');
    await field.blur();
    await error.waitFor({ state: 'hidden' });
    await expectInvalid(field, false);
  }
}, 20000);

test('bound toggles validate only their own row on blur', async () => {
  const { page, events } = await renderFields('Checkbox', 'Switch');
  for (const [index, role] of (['checkbox', 'switch'] as const).entries()) {
    const toggle = page.getByRole(role).nth(1);
    const error = page.getByText(/required/);
    await toggle.focus();
    await toggle.blur();
    await error.waitFor();
    await expectInvalid(toggle, true);
    expect(
      await page
        .getByRole(role)
        .or(error)
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('role') ?? node.textContent)),
    ).toEqual([role, role, index === 0 ? 'Checkbox required' : 'Switch required']);
    expect(await events()).toMatchObject({ writes: index, changes: index });
    await toggle.click();
    expect(await error.isVisible()).toBe(true);
    await toggle.blur();
    await error.waitFor({ state: 'hidden' });
    await expectInvalid(toggle, false);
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
  await expectInvalid(trigger, true);
  expect(await trigger.evaluate((el) => getComputedStyle(el).boxShadow)).toContain(
    'rgb(0, 0, 255)',
  );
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
  await expectInvalid(trigger, false);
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

async function openPopup(spec: Spec) {
  const { page } = await openCatalog();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setContent(`<style>
    body {
      --menu-background: navy; --menu-corner-shape: superellipse(1.33); --menu-padding: 7px; --menu-radius: 11px;
      --menu-border-color: red; --menu-border-width: 3px; --menu-shadow: 1px 2px black;
      --background-modifier-hover: teal; --layer-menu: 165; --layer-popover: 130;
      --modal-background: beige; --modal-radius: 13px; --modal-border-width: 2px;
      --modal-border-color: green; --modal-shadow: 2px 3px black;
      --background-modifier-cover: gray; --layer-modal: 150;
      --background-modifier-message: black; --tooltip-color: white; --layer-tooltip: 170;
    }
    article { --menu-background: red; --modal-background: red; --background-modifier-message: red; --layer-menu: 1 }
  </style><article></article><aside class="json-render-portals">
    <template shadowrootmode="open"><div class="json-render-root"></div></template>
  </aside>`);
  await page.evaluate(
    ({ spec, css }) => {
      const sheet = fixture.styleSheet(css);
      const portal = document.querySelector('aside')!.shadowRoot!;
      portal.adoptedStyleSheets = [sheet];
      const container = portal.querySelector('div');
      const note = document.querySelector('article')!;
      fixture.mount(spec, note, container);
      note.shadowRoot!.adoptedStyleSheets = [sheet];
    },
    { spec, css },
  );
  return page;
}

function popupStyle(locator: Locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      backgroundColor: style.backgroundColor,
      borderColor: style.borderColor,
      borderWidth: style.borderWidth,
      borderTopLeftRadius: style.borderTopLeftRadius,
      boxShadow: style.boxShadow,
      color: style.color,
      fill: style.fill,
      padding: style.padding,
      zIndex: style.zIndex,
    };
  });
}

test('popup layers use body menu styles for dropdowns and popovers', async () => {
  const page = await openPopup({
    root: 'stack',
    elements: {
      stack: { type: 'Stack', props: {}, children: ['menu', 'info'] },
      menu: {
        type: 'DropdownMenu',
        props: { label: 'Actions', items: [{ label: 'Save', value: 'save' }] },
      },
      info: { type: 'Popover', props: { trigger: 'Info', content: 'Details' } },
    },
  });
  await page.getByText('Actions').click();
  const surface = {
    backgroundColor: 'rgb(0, 0, 128)',
    borderColor: 'rgb(255, 0, 0)',
    borderWidth: '3px',
    borderTopLeftRadius: '11px',
    boxShadow: 'rgb(0, 0, 0) 1px 2px 0px 0px',
    padding: '7px',
  };
  expect(await popupStyle(page.getByRole('menu'))).toMatchObject({ ...surface, zIndex: '165' });
  if (await page.evaluate(() => CSS.supports('corner-shape', 'bevel'))) {
    const shape = await page
      .getByRole('menu')
      .evaluate((el) => getComputedStyle(el).getPropertyValue('corner-shape'));
    expect(shape).toBe('superellipse(1.33)');
  }
  await page.addStyleTag({
    content: 'body { --layer-menu: 175; --menu-background: green }',
  });
  expect(await popupStyle(page.getByRole('menu').locator('..'))).toMatchObject({ zIndex: '175' });
  expect(await popupStyle(page.getByRole('menu'))).toMatchObject({
    backgroundColor: 'rgb(0, 128, 0)',
  });
  const item = page.getByRole('menuitem');
  await item.hover();
  await expect.poll(() => popupStyle(item)).toMatchObject({ backgroundColor: 'rgb(0, 128, 128)' });
  await item.click();
  await page.getByText('Info').click();
  expect(await popupStyle(page.getByRole('dialog'))).toMatchObject({
    ...surface,
    backgroundColor: 'rgb(0, 128, 0)',
    zIndex: '130',
  });
}, 25000);

test.each(['Dialog', 'Drawer'])(
  'popup layers keep a Select usable over a %s',
  async (type) => {
    const page = await openPopup({
      root: 'modal',
      state: { open: true },
      elements: {
        modal: {
          type,
          props: { title: 'Preferences', description: 'Choose', openPath: '/open' },
          children: ['choice'],
        },
        choice: {
          type: 'Select',
          props: { label: 'Color', name: 'color', options: ['Blue', 'Green'] },
        },
      },
    });
    const modal = page.getByRole('dialog');
    const backdrop = page.locator('[data-slot$="-overlay"]');
    expect(await popupStyle(modal)).toMatchObject({
      backgroundColor: 'rgb(245, 245, 220)',
      borderColor: 'rgb(0, 128, 0)',
      borderWidth: '2px',
      borderTopLeftRadius: '13px',
      boxShadow: 'rgb(0, 0, 0) 2px 3px 0px 0px',
      zIndex: '150',
    });
    expect(await popupStyle(backdrop)).toMatchObject({
      backgroundColor: 'rgb(128, 128, 128)',
      zIndex: '150',
    });
    if (type === 'Drawer')
      expect(await modal.evaluate((el) => el.getBoundingClientRect().bottom)).toBe(1600);
    const trigger = page.getByRole('combobox');
    await trigger.click();
    const list = page.getByRole('listbox');
    expect(await popupStyle(list)).toMatchObject({
      backgroundColor: 'rgb(0, 0, 128)',
      borderTopLeftRadius: '11px',
      zIndex: '165',
    });
    await page.getByRole('option', { name: 'Green' }).click();
    await list.waitFor({ state: 'hidden' });
    expect(await trigger.textContent()).toContain('Green');
    await page.keyboard.press('Escape');
    await modal.waitFor({ state: 'hidden' });
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).pointerEvents))
      .toBe('auto');
  },
  25000,
);

test('popup layers use message and tooltip colors for the tooltip and arrow', async () => {
  const page = await openPopup({
    root: 'help',
    elements: { help: { type: 'Tooltip', props: { text: 'Hover', content: 'Details' } } },
  });
  await page.getByText('Hover').hover();
  const tooltip = page.locator('[data-slot="tooltip-content"]');
  const arrow = tooltip.locator('svg').first();
  expect(await popupStyle(tooltip)).toMatchObject({
    backgroundColor: 'rgb(0, 0, 0)',
    color: 'rgb(255, 255, 255)',
    zIndex: '170',
  });
  expect(await popupStyle(arrow)).toMatchObject({ fill: 'rgb(0, 0, 0)' });
  await page.addStyleTag({
    content:
      'body { --background-modifier-message: #232323; --tooltip-color: #fafafa; --layer-tooltip: 180 }',
  });
  expect(await popupStyle(tooltip)).toMatchObject({
    backgroundColor: 'rgb(35, 35, 35)',
    color: 'rgb(250, 250, 250)',
    zIndex: '180',
  });
  expect(await popupStyle(tooltip.locator('..'))).toMatchObject({ zIndex: '180' });
  expect(await popupStyle(arrow)).toMatchObject({ fill: 'rgb(35, 35, 35)' });
}, 25000);
