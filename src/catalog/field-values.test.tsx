import { createStateStore, type Spec } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { act } from 'react';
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
  const root = createRoot(document.body);
  onTestFinished(() => {
    act(() => root.unmount());
  });
  const store = createStateStore(state);
  const write = vi.fn();
  store.subscribe(write);
  const change = vi.fn();
  const props = {
    label: 'Name',
    name: 'name',
    placeholder: 'Choose',
    ...((type === 'Select' || type === 'Radio') && { options }),
    ...(value !== undefined && { value }),
  };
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
  return { read, store, write, change, render, unmount: () => act(() => root.unmount()) };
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
