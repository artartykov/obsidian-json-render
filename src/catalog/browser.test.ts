import { existsSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium, type Page } from 'playwright-core';
import { expect, test } from 'vitest';
import type { mount } from './browser.fixture';

declare const fixture: { mount: typeof mount };
declare const form: ReturnType<typeof mount>;

async function withCatalog(run: (page: Page) => Promise<void>) {
  const bundle = await build({
    entryPoints: ['src/catalog/browser.fixture.tsx'],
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
    await run(page);
  } finally {
    await browser.close();
  }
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
  await withCatalog(async (page) => {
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
  });
}, 20000);

test('compiled typography follows the note and the popup interface independently', async () => {
  await withCatalog(async (page) => {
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
    const css = readFileSync(new URL('./styles/tailwind.generated.css', import.meta.url), 'utf8');
    await page.evaluate((css) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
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

    await page
      .locator('.json-render button[role=combobox]:not([data-slot=select-trigger])')
      .click();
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
    expect(await link.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe(
      'line-through',
    );
    expect(await link.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(0, 0, 255)');
    await link.hover();
    expect(await link.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(255, 0, 0)');
    await link.click();
    expect(page.url()).toContain('#target');
  });
}, 20000);
