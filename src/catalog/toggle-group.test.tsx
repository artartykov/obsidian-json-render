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

function mount(type: string, state?: Record<string, unknown>) {
  const window = new Window();
  vi.stubGlobal('window', window);
  vi.stubGlobal('document', window.document);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.body;
  const root = createRoot(container);
  const store = createStateStore(state ?? {});
  const change = vi.fn();
  const props = { items, type, value: state ? { $bindState: '/selection' } : null };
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
    preview: () => renderToStaticMarkup(renderSpec(spec, store.getSnapshot(), 688)),
    store,
    unmount: () => act(() => root.unmount()),
    pressed: () =>
      Array.from(container.querySelectorAll('button[data-state="on"]'), (b) => b.textContent),
    click: async (label: string) => {
      const button = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent === label,
      );
      if (!button) throw new Error(label);
      change.mockClear();
      await act(async () => {
        button.click();
      });
      expect(change).toHaveBeenCalledTimes(1);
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
  const buttons = markupItems(group.preview(), 'body > div > div');
  expect(buttons.map((button) => button.textContent)).toEqual(items.map((item) => item.label));
  expect(buttons.filter(hasBackground).map((button) => button.textContent)).toEqual(labels);
  group.unmount();
});
