import { parseSpec } from '../spec';
import { createStateStore, type Spec } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { renderSpec } from '../render/render-spec';
import { markupItems } from './preview-test';
import { createRoot } from 'react-dom/client';
import { afterAll, expect, onTestFinished, test, vi } from 'vitest';
import { setStateInSource } from '../state/source';
import { registry } from './registry';

await vi.hoisted(async () => {
  const { Window } = await import('happy-dom');
  const window = new Window();
  for (const key of [
    'HTMLElement',
    'Element',
    'Node',
    'MutationObserver',
    'CustomEvent',
    'ResizeObserver',
    'NodeFilter',
    'Event',
    'HTMLInputElement',
  ] as const) {
    vi.stubGlobal(key, window[key]);
  }
  vi.stubGlobal('requestAnimationFrame', window.requestAnimationFrame.bind(window));
  vi.stubGlobal('cancelAnimationFrame', window.cancelAnimationFrame.bind(window));
  vi.stubGlobal('window', window);
  vi.stubGlobal('document', window.document);
  vi.stubGlobal('DocumentFragment', window.DocumentFragment);
  vi.stubGlobal('getComputedStyle', window.getComputedStyle.bind(window));
  vi.stubGlobal('HTMLFormElement', window.HTMLFormElement);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

function mount(
  type: string,
  value?: unknown,
  options = ['Bob', 'Alice'],
  state: Record<string, unknown> = { name: 'Bob' },
) {
  const props = {
    label: 'Name',
    name: 'name',
    placeholder: 'Choose',
    ...((type === 'Select' || type === 'Radio') && { options }),
    ...(value !== undefined && { value }),
  };
  return mountControl(type, props, state);
}

function mountControl(
  type: string,
  props: Record<string, unknown>,
  state: Record<string, unknown> = {},
) {
  const root = createRoot(document.body);
  onTestFinished(() => {
    act(() => root.unmount());
  });
  const store = createStateStore(state);
  const write = vi.fn();
  store.subscribe(write);
  const change = vi.fn();
  const spec: Spec = {
    root: 'field',
    elements: {
      field: { type, props, children: [], on: { change: { action: 'changed' } } },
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
  const read = () =>
    type === 'Radio'
      ? document.querySelector<HTMLButtonElement>('[role="radio"][aria-checked="true"]')
          ?.labels?.[0]?.textContent
      : (document.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')?.value ??
        document.querySelector('[role="combobox"]')?.textContent);
  const preview = () => renderToStaticMarkup(renderSpec(spec, store.getSnapshot(), 688));
  return { preview, read, store, write, change, render, unmount: () => act(() => root.unmount()) };
}

async function edit(value: string) {
  await act(async () => {
    const text = document.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
    if (text) {
      const prototype =
        text instanceof window.HTMLInputElement
          ? window.HTMLInputElement.prototype
          : window.HTMLTextAreaElement.prototype;
      Reflect.set(prototype, 'value', value, text);
      text.dispatchEvent(new window.Event('input', { bubbles: true }));
    } else {
      document
        .querySelector('[role="combobox"]')
        ?.dispatchEvent(
          new window.KeyboardEvent('keydown', { key: value.charAt(0), bubbles: true }),
        );
    }
  });
}

for (const type of ['Input', 'Textarea', 'Select']) {
  test(type + ' starts with its unbound value and keeps local edits', async () => {
    const field = mount(type, 'Alice');
    expect(field.read()).toBe('Alice');
    expect(field.write).not.toHaveBeenCalled();
    expect(field.change).not.toHaveBeenCalled();
    await edit('Bob');
    field.render();
    expect(field.read()).toBe('Bob');
    if (type === 'Select') {
      expect(field.change).toHaveBeenCalledTimes(1);
    } else {
      await edit('');
      field.render();
      expect(field.read()).toBe('');
    }
    expect(field.write).not.toHaveBeenCalled();
  });

  test.each([undefined, null, ''])(type + ' starts empty for %s', (value) => {
    const field = mount(type, value);
    expect(field.read()).toBe(type === 'Select' ? 'Choose' : '');
    expect(field.write).not.toHaveBeenCalled();
    expect(field.change).not.toHaveBeenCalled();
  });

  test(type + ' follows external updates and writes bound edits', async () => {
    const field = mount(type, { $bindState: '/name' });
    expect(field.read()).toBe('Bob');
    act(() => {
      field.store.set('/name', 'Alice');
    });
    expect(field.read()).toBe('Alice');
    await edit('Bob');
    expect(field.store.get('/name')).toBe('Bob');
    expect(field.read()).toBe('Bob');
  });
}

for (const type of ['Radio', 'Select']) {
  const options = ['', 'option-0', 'Yes'];
  const binding = { $bindState: '/name' };
  const unselected = type === 'Select' ? 'Choose' : undefined;

  async function choose(index: number) {
    if (type === 'Select') {
      await act(async () => {
        document
          .querySelector('[role="combobox"]')
          ?.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      });
    }
    const items = document.querySelectorAll<HTMLElement>(
      type === 'Radio' ? '[role="radio"]' : '[role="option"]',
    );
    await act(async () => {
      items[index]!.click();
    });
  }

  test(type + ' saves and reloads the exact selected option', async () => {
    const field = mount(type, binding, options, { name: 'Yes' });
    for (const index of [0, 1, 2, 0]) {
      field.change.mockClear();
      field.write.mockClear();
      await choose(index);
      expect(field.read()).toBe(options[index]);
      expect(field.store.get('/name')).toBe(options[index]);
      expect(field.change).toHaveBeenCalledTimes(1);
      expect(field.write).toHaveBeenCalledTimes(1);
    }
    const source = setStateInSource('{}', field.store.getSnapshot());
    field.unmount();
    const saved = JSON.parse(source) as { state: Record<string, unknown> };
    const restored = mount(type, binding, options, saved.state);
    expect(restored.store.get('/name')).toBe('');
    expect(restored.read()).toBe('');
  });

  test(type + ' keeps unbound choices across renders', async () => {
    const field = mount(type, null, options);
    expect(field.read()).toBe(type === 'Select' ? 'Choose' : '');
    for (const index of [1, 2, 0]) {
      await choose(index);
      field.render();
      expect(field.read()).toBe(options[index]);
    }
    expect(field.write).not.toHaveBeenCalled();
  });

  test(type + ' leaves a missing binding value unselected', () => {
    const field = mount(type, binding, options, {});
    expect(field.read()).toBe(unselected);
    expect(field.write).not.toHaveBeenCalled();
    expect(field.change).not.toHaveBeenCalled();
  });

  test(type + ' follows bound empty strings without writing or emitting changes', () => {
    const field = mount(type, binding, ['Yes', ''], { name: '' });
    expect(field.read()).toBe('');
    expect(field.write).not.toHaveBeenCalled();
    for (const value of ['Yes', null, '']) {
      act(() => {
        field.store.set('/name', value);
      });
      expect(field.read()).toBe(value ?? unselected);
    }
    expect(field.write).toHaveBeenCalledTimes(3);
    expect(field.change).not.toHaveBeenCalled();
  });
}

test('Select keeps its placeholder when no option matches the bound empty string', () => {
  const field = mount('Select', { $bindState: '/name' }, ['Yes', 'No'], { name: '' });
  expect(field.read()).toBe('Choose');
  expect(field.write).not.toHaveBeenCalled();
  expect(field.change).not.toHaveBeenCalled();
});

test.each([
  { value: 'Alice', expected: 'Alice' },
  { value: { $state: '/name' }, expected: '' },
  { value: null, expected: 'Bob' },
  { value: undefined, expected: 'Bob' },
])('Radio starts with $expected for $value in both renderers', async ({ value, expected }) => {
  const options = ['Bob', 'Alice', 'Alice', ''];
  const field = mount('Radio', value, options, { name: '' });
  expect(field.read()).toBe(expected);
  const checked = options.map((_, i) => i === options.indexOf(expected));
  const radios = document.querySelectorAll<HTMLElement>('[role="radio"]');
  expect(Array.from(radios, (radio) => radio.getAttribute('aria-checked') === 'true')).toEqual(
    checked,
  );
  const preview = markupItems(field.preview(), 'body > *')[0]!;
  for (const dot of preview.querySelectorAll('[tw~="bg-primary"]')) dot.replaceWith('●');
  expect(preview.textContent).toBe(
    'Name' + options.map((label, i) => (checked[i] ? '●' + label : label)).join(''),
  );
  expect(field.change).not.toHaveBeenCalled();
  const index = expected === 'Bob' ? 1 : 0;
  await act(async () => {
    radios[index]!.click();
  });
  field.render();
  expect(field.read()).toBe(options[index]);
  expect(field.write).not.toHaveBeenCalled();
  expect(field.change).toHaveBeenCalledTimes(1);
});

const buttons = ['A', 'B', ''].map((value) => ({ value, label: value || 'Empty' }));
const selectedButton = () => document.querySelector('button.bg-primary')?.textContent;

test.each([
  { selected: 'B', expected: 'B' },
  { selected: { $state: '/choice' }, expected: 'Empty' },
  { selected: null, expected: 'A' },
  { selected: undefined, expected: 'A' },
])('ButtonGroup starts with $expected for $selected', async ({ selected, expected }) => {
  const field = mountControl('ButtonGroup', { buttons, selected }, { choice: '' });
  expect(selectedButton()).toBe(expected);
  expect(
    markupItems(field.preview(), '[tw~="bg-primary"]').map((item) => item.textContent),
  ).toEqual([expected]);
  expect(field.change).not.toHaveBeenCalled();
  await act(async () => {
    document.querySelectorAll('button')[expected === 'A' ? 1 : 0]!.click();
  });
  field.render();
  expect(selectedButton()).toBe(expected === 'A' ? 'B' : 'A');
  expect(field.change).toHaveBeenCalledTimes(1);
  expect(field.write).not.toHaveBeenCalled();
});

test('ButtonGroup follows external updates and writes bound selections', async () => {
  const field = mountControl(
    'ButtonGroup',
    { buttons, selected: { $bindState: '/choice' } },
    { choice: 'A' },
  );
  act(() => {
    field.store.set('/choice', 'B');
  });
  expect(selectedButton()).toBe('B');
  await act(async () => {
    document.querySelector('button')!.click();
  });
  expect(field.store.get('/choice')).toBe('A');
});

const sliderValue = () => document.querySelector('[role="slider"]')?.getAttribute('aria-valuenow');

async function incrementSlider() {
  await act(async () => {
    document
      .querySelector('[role="slider"]')!
      .dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  });
}

test.each([
  { value: 40, min: 0, expected: 40, position: '40%' },
  { value: { $state: '/level' }, min: -100, expected: 0, position: '50%' },
  { value: null, min: -10, expected: -10, position: '0%' },
  { value: undefined, min: undefined, expected: 0, position: '0%' },
])('Slider starts at $expected for $value', async ({ value, min, expected, position }) => {
  const field = mountControl('Slider', { label: 'Level', min, value }, { level: 0 });
  expect(sliderValue()).toBe(String(expected));
  expect(document.body.textContent).toBe('Level' + expected);
  const preview = field.preview();
  expect(markupItems(preview, '[tw~="text-muted-foreground"]')[0]?.textContent).toBe(
    String(expected),
  );
  expect(markupItems(preview, '[tw~="bg-primary"]')[0]?.getAttribute('style')).toContain(
    'width:' + position,
  );
  expect(markupItems(preview, '[tw~="bg-slider-thumb"]')[0]?.getAttribute('style')).toContain(
    'left:' + position,
  );
  expect(field.change).not.toHaveBeenCalled();
  await incrementSlider();
  field.render();
  expect(sliderValue()).toBe(String(expected + 1));
  expect(field.write).not.toHaveBeenCalled();
  expect(field.change).toHaveBeenCalledTimes(1);
});

test('Slider follows external updates and writes bound edits', async () => {
  const field = mountControl('Slider', { value: { $bindState: '/level' } }, { level: 10 });
  act(() => {
    field.store.set('/level', 40);
  });
  expect(sliderValue()).toBe('40');
  await incrementSlider();
  expect(field.store.get('/level')).toBe(41);
});

function mountParsed(source: object) {
  const result = parseSpec(JSON.stringify(source));
  if (!result.ok) throw new Error(result.errors.join('\n'));
  const root = createRoot(document.body);
  onTestFinished(() => {
    act(() => root.unmount());
  });
  const store = createStateStore(result.spec.state ?? {});
  act(() =>
    root.render(
      <JSONUIProvider registry={registry} store={store}>
        <Renderer spec={result.spec} registry={registry} />
      </JSONUIProvider>,
    ),
  );
  return store;
}

test('Select reports invalid refreshes and local edits and recovers in place', () => {
  const store = mountParsed({
    root: 'choice',
    state: { options: ['A'] },
    elements: {
      choice: {
        type: 'Select',
        props: {
          name: 'choice',
          label: 'Choice',
          options: { $state: '/options' },
          value: { $bindState: '/unset' },
        },
      },
    },
  });
  const alert = () => document.querySelector('[role="alert"]')?.textContent;
  expect(document.querySelector('[role="combobox"]')).toBeTruthy();
  act(() => store.update({ '/options': 'bad' }));
  expect(alert()).toContain('elements.choice.props.options');
  act(() => store.update({ '/options': ['B'] }));
  expect(document.querySelector('[role="combobox"]')).toBeTruthy();
  act(() => store.set('/options', 'bad'));
  expect(alert()).toContain('elements.choice.props.options');
});

test('repeated checkboxes resolve labels and write to the selected item', async () => {
  const store = mountParsed({
    root: 'list',
    state: {
      tasks: [
        { title: 'First', done: true },
        { title: 'Second', done: false },
      ],
    },
    elements: {
      list: { type: 'Stack', props: {}, repeat: { statePath: '/tasks' }, children: ['task'] },
      task: {
        type: 'Checkbox',
        props: {
          name: 'task',
          checked: { $bindItem: 'done' },
          label: {
            $cond: { $index: true, eq: 0 },
            $then: { $item: 'title' },
            $else: { $template: 'Task ${title}' },
          },
        },
      },
    },
  });
  expect(document.body.textContent).toContain('First');
  expect(document.body.textContent).toContain('Task Second');
  const boxes = document.querySelectorAll<HTMLButtonElement>('[role="checkbox"]');
  expect(boxes[0]?.getAttribute('aria-checked')).toBe('true');
  expect(boxes[1]?.getAttribute('aria-checked')).toBe('false');
  await act(async () => boxes[1]!.click());
  expect(store.get('/tasks/1/done')).toBe(true);
  expect(store.get('/tasks/0/done')).toBe(true);
});
