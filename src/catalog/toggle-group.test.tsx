import { hasBackground, markupItems } from './preview-test';
import { createStateStore, type Spec } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { Window } from 'happy-dom';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, test, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { registry } from './registry';
import { renderSpec } from '../render/render-spec';

const items = ['x,y', 'x', 'y', ''].map((value) => ({ value, label: value || 'Empty' }));

const other = { label: 'Other', value: 'other' };
const empty = { label: 'Empty', value: '' };
const singleItems = [other, empty];

function mount(
  type: string,
  state?: Record<string, unknown>,
  options = items,
  value: unknown = state ? { $bindState: '/selection' } : undefined,
) {
  const window = new Window();
  vi.stubGlobal('window', window);
  vi.stubGlobal('document', window.document);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.body;
  const root = createRoot(container);
  const store = createStateStore(state ?? {});
  const change = vi.fn();
  const props = { items: options, type, ...(value !== undefined && { value }) };
  const spec: Spec = {
    root: 'group',
    elements: {
      group: { type: 'ToggleGroup', props, children: [], on: { change: { action: 'changed' } } },
    },
  };
  const render = () =>
    act(() => {
      root.render(
        <JSONUIProvider registry={registry} store={store} handlers={{ changed: change }}>
          <Renderer spec={spec} registry={registry} />
        </JSONUIProvider>,
      );
    });
  render();
  return {
    render,
    change,
    highlighted: () => {
      const preview = renderToStaticMarkup(renderSpec(spec, store.getSnapshot(), 688));
      const buttons = markupItems(preview, 'body > div > div');
      expect(buttons.map((button) => button.textContent)).toEqual(
        options.map((item) => item.label),
      );
      return buttons.filter(hasBackground).map((button) => button.textContent);
    },
    store,
    unmount: () => act(() => root.unmount()),
    pressed: () =>
      Array.from(container.querySelectorAll('button[data-state="on"]'), (b) => b.textContent),
    click: async (label: string, expectedChanges = 1) => {
      const button = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent === label,
      );
      if (!button) throw new Error(label);
      change.mockClear();
      await act(async () => {
        button.click();
      });
      expect(change).toHaveBeenCalledTimes(expectedChanges);
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('multiple toggles keep comma-containing values separate', async () => {
  const group = mount('multiple', { selection: [] });
  await group.click('x,y');
  expect(group.pressed()).toEqual(['x,y']);
  await group.click('x');
  await group.click('x,y');
  expect(group.pressed()).toEqual(['x']);
  expect(group.store.get('/selection')).toEqual(['x']);
  group.unmount();
});

test('empty values survive JSON reload and toggle independently', async () => {
  const group = mount('multiple', { selection: [] });
  await group.click('Empty');
  expect(group.pressed()).toEqual(['Empty']);
  await group.click('x,y');
  const saved = JSON.stringify(group.store.getSnapshot());
  expect(saved).toBe('{"selection":["","x,y"]}');
  group.unmount();

  const loaded = mount('multiple', JSON.parse(saved) as Record<string, unknown>);
  expect(loaded.pressed()).toEqual(['x,y', 'Empty']);
  await loaded.click('Empty');
  expect(loaded.store.get('/selection')).toEqual(['x,y']);
  await loaded.click('x,y');
  expect(loaded.store.get('/selection')).toEqual([]);
  expect(loaded.pressed()).toEqual([]);
  loaded.unmount();
});

test('local selections survive a rerender', async () => {
  const group = mount('multiple');
  await group.click('Empty');
  group.render();
  expect(group.pressed()).toEqual(['x,y', 'Empty']);
  group.unmount();
});

test('single selection writes one string', async () => {
  const group = mount('single', { selection: 'y' });
  await group.click('x,y');
  expect(group.store.get('/selection')).toBe('x,y');
  expect(group.pressed()).toEqual(['x,y']);
  group.unmount();
});

test.each([
  { selection: ['x,y'], labels: ['x,y'] },
  { selection: ['x', 'y'], labels: ['x', 'y'] },
  { selection: [''], labels: ['Empty'] },
  { selection: [], labels: [] },
  { selection: 'x,y', labels: ['x,y'] },
])('PNG preview highlights $selection', ({ selection, labels }) => {
  const type = Array.isArray(selection) ? 'multiple' : 'single';
  const group = mount(type, { selection });
  expect(group.pressed()).toEqual(labels);
  expect(group.highlighted()).toEqual(labels);
  group.unmount();
});

test.each([
  { state: { selection: '' }, labels: ['Empty'] },
  { state: { selection: 'other' }, labels: ['Other'] },
  { state: {}, labels: [] },
  { state: { selection: null }, labels: [] },
])('bound single selection renders $state without changes', ({ state, labels }) => {
  const group = mount('single', { ...state }, singleItems);
  expect(group.pressed()).toEqual(labels);
  expect(group.highlighted()).toEqual(labels);
  expect(group.store.getSnapshot()).toStrictEqual(state);
  expect(group.change).not.toHaveBeenCalled();
  group.unmount();
});

test.each([{ selection: 'other' }, {}, { selection: null }])(
  'single selection switches from %j to Empty and back to Other',
  async (state) => {
    const group = mount('single', state, singleItems);
    for (const { label, value } of [empty, other]) {
      for (const expectedChanges of [1, 0]) {
        await group.click(label, expectedChanges);
        expect(group.store.get('/selection')).toBe(value);
        expect(group.pressed()).toEqual([label]);
        expect(group.highlighted()).toEqual([label]);
      }
    }
    group.unmount();
  },
);

test.each(singleItems)(
  'single selection retains $label across JSON reload',
  async ({ label, value }) => {
    const group = mount('single', {}, singleItems);
    await group.click(label);
    const saved = JSON.stringify(group.store.getSnapshot());
    group.unmount();

    const loaded = mount('single', JSON.parse(saved) as Record<string, unknown>, singleItems);
    expect(loaded.store.get('/selection')).toBe(value);
    expect(loaded.pressed()).toEqual([label]);
    expect(loaded.highlighted()).toEqual([label]);
    loaded.unmount();
  },
);

test.each([
  { type: 'single', initial: '', labels: ['Empty'] },
  { type: 'single', initial: 'y', labels: ['y'] },
  { type: 'single', initial: null, labels: ['x,y'] },
  { type: 'single', initial: undefined, labels: ['x,y'] },
  { type: 'multiple', initial: ['x,y', 'y'], labels: ['x,y', 'y'] },
  { type: 'multiple', initial: [], labels: [] },
  { type: 'multiple', initial: null, labels: ['x,y'] },
  { type: 'multiple', initial: undefined, labels: ['x,y'] },
])('unbound $type starts with $initial', ({ type, initial, labels }) => {
  const group = mount(type, undefined, items, initial);
  expect(group.pressed()).toEqual(labels);
  expect(group.highlighted()).toEqual(labels);
  expect(group.change).not.toHaveBeenCalled();
  group.unmount();
});

test('unbound single selection keeps an empty string edit', async () => {
  const group = mount('single', undefined, singleItems, 'other');
  await group.click('Empty');
  group.render();
  expect(group.pressed()).toEqual(['Empty']);
  expect(group.store.getSnapshot()).toEqual({});
  group.unmount();
});

test.each(['single', 'multiple'])('%s has no selection without items', (type) => {
  const group = mount(type, undefined, []);
  expect(group.pressed()).toEqual([]);
  expect(group.highlighted()).toEqual([]);
  group.unmount();
});

test('multiple selection keeps edits local after starting from state', async () => {
  const group = mount('multiple', { selection: ['y'] }, items, { $state: '/selection' });
  expect(group.pressed()).toEqual(['y']);
  expect(group.highlighted()).toEqual(['y']);
  await group.click('x,y');
  group.render();
  expect(group.pressed()).toEqual(['x,y', 'y']);
  expect(group.store.get('/selection')).toEqual(['y']);
  group.unmount();
});

test.each([
  { type: 'single', initial: 'x', updated: '', labels: ['Empty'] },
  { type: 'multiple', initial: ['x'], updated: ['x,y', 'y'], labels: ['x,y', 'y'] },
])(
  'bound $type follows external updates without emitting changes',
  ({ type, initial, updated, labels }) => {
    const group = mount(type, { selection: initial });
    act(() => {
      group.store.set('/selection', updated);
    });
    expect(group.pressed()).toEqual(labels);
    expect(group.highlighted()).toEqual(labels);
    expect(group.change).not.toHaveBeenCalled();
    group.unmount();
  },
);
