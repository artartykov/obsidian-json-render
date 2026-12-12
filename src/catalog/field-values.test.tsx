import { createStateStore, type Spec } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, expect, onTestFinished, test, vi } from 'vitest';
import { registry } from './registry';

await vi.hoisted(async () => {
  const { Window } = await import('happy-dom');
  const window = new Window();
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

function mount(type: string, value?: unknown) {
  const root = createRoot(document.body);
  onTestFinished(() => {
    act(() => root.unmount());
  });
  const store = createStateStore({ name: 'Bob' });
  const write = vi.fn();
  store.subscribe(write);
  const change = vi.fn();
  const props = {
    label: 'Name',
    name: 'name',
    placeholder: 'Choose',
    ...(type === 'Select' && { options: ['Bob', 'Alice'] }),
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
    document.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')?.value ??
    document.querySelector('[role="combobox"]')?.textContent;
  return { read, store, write, change, render };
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
