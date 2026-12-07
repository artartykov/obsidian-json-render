import { createStateStore, type Spec } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { registry } from './registry';
import { toggleSizeClass } from './toggle-size';
import { parseSpec } from '../spec';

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

  test('renders catalog components', () => {
    const html = render({
      root: 'b',
      elements: { b: { type: 'Button', props: { label: 'Save', variant: 'primary' } } },
    });
    expect(html).toMatch(/^<button data-slot="button"[^>]*bg-primary[^>]*>Save<\/button>$/);
  });

  test.each(['Stack', 'Card', 'Grid'])('marks a %s bound to press', (type) => {
    const press = { action: 'setState', params: { statePath: '/pressed', value: true } };
    const element = (on?: object) => ({
      root: 'c',
      elements: { c: { type, props: {}, on } },
    });
    expect(render(element({ press }))).toContain('data-pressable=""');
    expect(render(element())).not.toContain('data-pressable');
  });

  test.each([
    ['Stack', { direction: 'vertical' }, 'flex-col', '@md:flex-row'],
    ['Grid', { columns: 1 }, 'grid-cols-1', '@md:grid-cols-3'],
  ])('keeps a container variant next to the %s prop class', (type, props, base, variant) => {
    const html = render({
      root: 'c',
      elements: { c: { type, props: { ...props, className: variant } } },
    });
    const classes = /class="([^"]*)"/.exec(html)?.[1]?.split(' ');
    expect(classes).toContain(base);
    expect(classes).toContain(variant);
  });

  test('lets className stop a horizontal Stack from wrapping', () => {
    const html = render({
      root: 'c',
      elements: {
        c: { type: 'Stack', props: { direction: 'horizontal', className: 'flex-nowrap' } },
      },
    });
    const classes = /class="([^"]*)"/.exec(html)?.[1]?.split(' ');
    expect(classes).toContain('flex-nowrap');
    expect(classes).not.toContain('flex-wrap');
  });

  const toggles = [
    ['Checkbox', { label: 'Done', name: 'done' }],
    ['Radio', { label: 'Pick', name: 'pick', options: ['a', 'b'] }],
    ['Switch', { label: 'On', name: 'on' }],
  ] as const;

  test.each(toggles)('sizes a %s from the Obsidian checkbox size', (type, props) => {
    const html = (size?: string) =>
      render({ root: 'c', elements: { c: { type, props: { ...props, size } } } });
    expect(html()).toContain(toggleSizeClass('md'));
    expect(html('lg')).toContain(toggleSizeClass('lg'));
  });

  test('renders DataTable rows from state with paging', () => {
    const html = render({
      root: 't',
      state: { rows: [{ name: 'Ann' }, { name: 'Bob' }, { name: 'Cid' }] },
      elements: {
        t: {
          type: 'DataTable',
          props: {
            columns: [{ key: 'name', label: 'Name' }],
            data: { $state: '/rows' },
            pageSize: 2,
          },
        },
      },
    });
    expect(html).toContain('Ann');
    expect(html).toContain('Bob');
    expect(html).not.toContain('Cid');
    expect(html).toContain('Page 1 of 2');
  });

  test('skips DataTable and Chart entries from state that are not objects', () => {
    const html = render({
      root: 's',
      state: {
        rows: [{ name: 'Ann', size: 2 }, null, 3],
        columns: [null, { key: 'name', label: 'Name' }],
        series: [null, { key: 'size' }],
      },
      elements: {
        s: { type: 'Stack', props: {}, children: ['t', 'c'] },
        t: {
          type: 'DataTable',
          props: { columns: { $state: '/columns' }, data: { $state: '/rows' } },
        },
        c: {
          type: 'Chart',
          props: {
            type: 'pie',
            data: { $state: '/rows' },
            labelKey: 'name',
            series: { $state: '/series' },
          },
        },
      },
    });
    expect(html.match(/Ann/g)).toHaveLength(2);
  });

  test('shows the bound date in Calendar and DatePicker', () => {
    const html = render({
      root: 's',
      state: { due: '2025-03-14' },
      elements: {
        s: { type: 'Stack', props: {}, children: ['c', 'p'] },
        c: { type: 'Calendar', props: { locale: 'en-US', value: { $bindState: '/due' } } },
        p: {
          type: 'DatePicker',
          props: { label: 'Due', name: 'due', locale: 'en-US', value: { $bindState: '/due' } },
        },
      },
    });
    expect(html).toContain('March 2025');
    expect(html).toMatch(/data-selected-single="true"[^>]*>14</);
    expect(html).toContain('March 14, 2025');
  });

  test('shows the bound Combobox value', () => {
    const html = render({
      root: 'c',
      state: { pick: 'Beta' },
      elements: {
        c: {
          type: 'Combobox',
          props: {
            label: 'Pick',
            name: 'pick',
            options: ['Alpha', 'Beta'],
            value: { $bindState: '/pick' },
          },
        },
      },
    });
    expect(html).toContain('role="combobox"');
    expect(html).toContain('>Beta</span>');
  });
});
