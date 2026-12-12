import { createStateStore, type Spec } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { Window } from 'happy-dom';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, onTestFinished, test, vi } from 'vitest';
import { gridColumnWidth } from '../catalog/components/grid.satori';
import { registry } from '../catalog/registry';
import { parseSpec } from '../spec';
import { renderSpec } from './render-spec';

function mount(
  type: string,
  props: object,
  state: Record<string, unknown> = {},
  children: string[] = [],
) {
  const on =
    type === 'Pagination'
      ? { change: { action: 'setState', params: { statePath: '/changed', value: true } } }
      : undefined;
  const items = Object.fromEntries(
    children.map((text) => [text, { type: 'Text', props: { text } }]),
  );
  const parsed = parseSpec(
    JSON.stringify({
      root: 'root',
      state,
      elements: { root: { type, props, children, on }, ...items },
    }),
  );
  if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
  const spec: Spec = parsed.spec;
  const window = new Window();
  vi.stubGlobal('window', window);
  vi.stubGlobal('document', window.document);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.body;
  const root = createRoot(container);
  onTestFinished(async () => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
    await window.happyDOM.close();
  });
  const store = createStateStore(state);
  act(() =>
    root.render(
      <JSONUIProvider registry={registry} store={store}>
        <Renderer spec={spec} registry={registry} />
      </JSONUIProvider>,
    ),
  );
  const preview = () => {
    const markup = renderToStaticMarkup(renderSpec(spec, store.getSnapshot(), 648));
    return new window.DOMParser().parseFromString(markup, 'text/html').body;
  };
  return { container, store, preview };
}

function expectCurrentPage({ container, preview }: ReturnType<typeof mount>, page: number) {
  const current = container.querySelectorAll('[aria-current="page"]');
  expect(Array.from(current, (link) => link.textContent)).toEqual([String(page)]);
  const png = preview();
  const boxes = Array.from(png.querySelectorAll('[tw]'));
  const bordered = boxes.filter((box) => box.matches('[tw~="border"]'));
  const raised = boxes.filter((box) =>
    box
      .getAttribute('tw')
      ?.split(/\s+/)
      .some((token) => token.startsWith('shadow-') && token !== 'shadow-none'),
  );
  expect(bordered.map((box) => box.textContent)).toEqual([String(page)]);
  expect(raised).toEqual(bordered);
  return png;
}

test('uses the last page after the total shrinks', async () => {
  const pagination = mount(
    'Pagination',
    { page: { $bindState: '/page' }, totalPages: { $state: '/total' } },
    { page: 9, total: 10 },
  );
  const { container, store } = pagination;
  act(() => store.set('/total', 8));
  expectCurrentPage(pagination, 8);
  const click = async (direction: string) => {
    const link = container.querySelector<HTMLAnchorElement>(
      `[aria-label="Go to ${direction} page"]`,
    );
    if (!link) throw new Error('Missing link');
    await act(async () => link.click());
  };
  expect(store.getSnapshot()).toEqual({ page: 9, total: 8 });
  await click('next');
  expect(store.getSnapshot()).toEqual({ page: 9, total: 8 });
  await click('previous');
  expect(store.getSnapshot()).toEqual({ page: 7, total: 8, changed: true });
  act(() => store.update({ '/page': 1, '/changed': false }));
  await click('previous');
  expect(store.getSnapshot()).toEqual({ page: 1, total: 8, changed: false });
  await click('next');
  expect(store.getSnapshot()).toEqual({ page: 2, total: 8, changed: true });
});

test.each([
  ['Pagination', 'page', [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, 1e20, '2']],
  ['Pagination', 'totalPages', [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, 1e20, '2', null]],
  ['Grid', 'columns', [0, -1, 1.5, 7, 1e20, '2']],
] as const)('%s reports invalid updates to %s in both renderers', (type, prop, invalid) => {
  const props = type === 'Pagination' ? { totalPages: 8 } : {};
  const { container, store, preview } = mount(
    type,
    { ...props, [prop]: { $bindState: '/value' } },
    { value: 2 },
  );
  expect(preview().firstChild).toBeTruthy();
  for (const value of invalid) {
    act(() => store.set('/value', value));
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(prop);
    expect(preview).toThrow(prop);
  }
  act(() => store.set('/value', 2));
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(preview().firstChild).toBeTruthy();
});

const max = Number.MAX_SAFE_INTEGER;

test.each([
  [undefined, 1, 1, [1]],
  [null, 8, 1, [1, 2, '…', 8]],
  [1, 7, 1, [1, 2, 3, 4, 5, 6, 7]],
  [4, 8, 4, [1, '…', 3, 4, 5, '…', 8]],
  [8, 8, 8, [1, '…', 7, 8]],
  [9, 8, 8, [1, '…', 7, 8]],
  [max - 3, max, max - 3, [1, '…', max - 4, max - 3, max - 2, '…', max]],
  [max, max, max, [1, '…', max - 1, max]],
] as const)('renders page %s of %s in React and PNG', (page, totalPages, active, expected) => {
  const pagination = mount('Pagination', { page, totalPages });
  const { container } = pagination;
  const png = expectCurrentPage(pagination, active);
  const links = Array.from(container.querySelectorAll('li')).slice(1, -1);
  const boxes = Array.from(png.querySelectorAll('[tw~="w-9"]'));
  expect(links.map((link) => link.querySelector('a')?.textContent ?? '…')).toEqual(
    expected.map(String),
  );
  expect(boxes.map((box) => box.textContent)).toEqual(expected.map(String));
});

test.each([
  [undefined, 1, 648],
  [null, 1, 648],
  [1, 1, 648],
  [2, 2, 318],
  [3, 3, 208],
  [4, 4, 153],
  [5, 5, 120],
  [6, 6, 98],
] as const)('lays out Grid columns %s with 12px gaps', (columns, count, width) => {
  const children = [...'ABCDEFG'];
  const { container, preview } = mount('Grid', { columns }, {}, children);
  expect(container.firstElementChild?.classList.contains(`grid-cols-${count}`)).toBe(true);
  expect(gridColumnWidth({ columns }, 648)).toBe(width);
  const png = preview();
  expect(png.textContent).toBe('ABCDEFG');
  const rows = Array.from(png.querySelectorAll('[tw="flex w-full"]'));
  expect(rows).toHaveLength(Math.ceil(children.length / count));
  for (const row of rows) expect(row.childElementCount).toBe(count);
});
