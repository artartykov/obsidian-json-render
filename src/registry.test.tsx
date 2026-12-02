import { createStateStore, type Spec } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { registry } from './registry';
import { parseSpec } from './spec';

function render(spec: object): string {
  const result = parseSpec(JSON.stringify(spec));
  if (!result.ok) throw new Error(result.errors.join('\n'));
  const parsed: Spec = result.spec;
  return renderToStaticMarkup(
    <JSONUIProvider registry={registry} store={createStateStore(parsed.state ?? {})}>
      <Renderer spec={parsed} registry={registry} />
    </JSONUIProvider>,
  );
}

const form = (state: Record<string, unknown>) => ({
  root: 'stack',
  state,
  elements: {
    stack: { type: 'Stack', props: {}, children: ['name', 'done', 'badge'] },
    name: { type: 'Input', props: { label: 'Name', name: 'name', value: { $bindState: '/name' } } },
    done: {
      type: 'Checkbox',
      props: { label: 'Done', name: 'done', checked: { $bindState: '/done' } },
    },
    badge: { type: 'Badge', props: { text: 'Completed' }, visible: { $state: '/done' } },
  },
});

describe('registry', () => {
  test('shows bound values from the spec state', () => {
    const html = render(form({ name: 'Write docs', done: true }));
    expect(html).toContain('value="Write docs"');
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain('Completed');
  });

  test('hides elements whose visibility condition is false', () => {
    const html = render(form({ name: '', done: false }));
    expect(html).toContain('aria-checked="false"');
    expect(html).not.toContain('Completed');
  });

  test('renders shadcn components', () => {
    const html = render({
      root: 'b',
      elements: { b: { type: 'Button', props: { label: 'Save', variant: 'primary' } } },
    });
    expect(html).toMatch(/^<button data-slot="button"[^>]*bg-primary[^>]*>Save<\/button>$/);
  });

  const toggle = { action: 'setState', params: { statePath: '/done', value: true } };
  const wrapper = '<div style="display:contents">';

  test.each([
    ['Stack', {}],
    ['Badge', { text: 'x' }],
    ['Alert', { title: 'x' }],
  ])('wraps %s bound to press', (type, props) => {
    const html = render({ root: 'a', elements: { a: { type, props, on: { press: toggle } } } });
    expect(html.startsWith(wrapper)).toBe(true);
  });

  test.each([
    ['Button', { label: 'Save' }],
    ['Toggle', { label: 'x' }],
    ['Checkbox', { label: 'x', name: 'x' }],
  ])('leaves %s, which has events of its own, unwrapped', (type, props) => {
    const html = render({ root: 'a', elements: { a: { type, props, on: { press: toggle } } } });
    expect(html).not.toContain(wrapper);
  });

  test('leaves elements without press unwrapped', () => {
    expect(render(form({ name: '', done: false }))).not.toContain(wrapper);
    const menu = render({
      root: 'a',
      elements: { a: { type: 'Stack', props: {}, on: { contextMenu: toggle } } },
    });
    expect(menu).not.toContain(wrapper);
  });

  test('keeps catalog slot checks', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render({
      root: 'card',
      elements: {
        card: { type: 'Card', props: {}, slots: { footer: ['text'] } },
        text: { type: 'Text', props: { text: 'x' } },
      },
    });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Unknown slot "footer"'));
    warn.mockRestore();
  });
});
