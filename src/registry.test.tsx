import { createStateStore, type Spec } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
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
    stack: { type: 'Stack', props: {}, children: ['name', 'priority', 'done', 'badge'] },
    name: { type: 'Input', props: { value: { $bindState: '/name' } } },
    priority: {
      type: 'Select',
      props: { value: { $bindState: '/priority' }, options: ['low', 'high'] },
    },
    done: { type: 'Checkbox', props: { label: 'Done', checked: { $bindState: '/done' } } },
    badge: {
      type: 'Badge',
      props: { text: 'Completed', color: 'green' },
      visible: { $state: '/done' },
    },
  },
});

describe('registry', () => {
  test('shows bound values from the spec state', () => {
    const html = render(form({ name: 'Write docs', priority: 'high', done: true }));
    expect(html).toContain('value="Write docs"');
    expect(html).toContain('<option value="high" selected="">');
    expect(html).toContain('checked=""');
    expect(html).toContain('json-render-badge-green');
  });

  test('hides elements whose visibility condition is false', () => {
    const html = render(form({ name: '', priority: 'low', done: false }));
    expect(html).not.toContain('checked=""');
    expect(html).not.toContain('Completed');
  });

  test('maps button variants to Obsidian classes', () => {
    const html = render({
      root: 'b',
      elements: { b: { type: 'Button', props: { label: 'Save', variant: 'primary' } } },
    });
    expect(html).toBe('<button class="json-render-button mod-cta">Save</button>');
  });
});
