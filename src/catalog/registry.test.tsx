import { hasBackground, markupItems } from './preview-test';
import { createStateStore, type Spec } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { registry } from './registry';
import { toggleSizeClass } from './toggle-size';
import { renderSpec } from '../render/render-spec';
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
  test.each([
    ['Select', { label: 'Pick', name: 'pick', options: { $state: '/bad' } }, 'bad', 'options'],
    ['Table', { columns: ['Name'], rows: { $state: '/bad' } }, [['ok'], 'bad'], 'rows.1'],
  ] as const)('reports invalid resolved %s props', (type, props, bad, path) => {
    const html = render({ root: 'field', state: { bad }, elements: { field: { type, props } } });
    expect(html).toContain('role="alert"');
    expect(html).toContain('elements.field.props.' + path);
  });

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

describe('Tabs', () => {
  const tabs = [
    { label: 'Home', value: 'home' },
    { label: 'Settings', value: 'settings' },
    { label: 'Empty', value: '' },
  ];
  const binding = { $bindState: '/tab' };

  test.each([
    { state: {}, expected: 'Settings' },
    { state: { tab: null }, expected: 'Settings' },
    { state: { tab: 'home' }, expected: 'Home' },
    { state: { tab: '' }, expected: 'Empty' },
    { state: {}, defaultValue: null, expected: 'Home' },
    { state: {}, value: 'home', expected: 'Settings' },
  ])(
    'selects the same tab in both renderers for %j',
    ({ state, value = binding, defaultValue = 'settings', expected }) => {
      const props = { tabs, defaultValue, value };
      const spec = { root: 't', elements: { t: { type: 'Tabs', props } }, state };
      const selected = markupItems(render(spec), '[role="tab"][aria-selected="true"]');
      expect(selected.map((tab) => tab.textContent)).toEqual([expected]);
      const preview = renderToStaticMarkup(renderSpec(spec, state, 688));
      const items = markupItems(preview, 'body > div > div > div');
      expect(items.map((item) => item.textContent)).toEqual(tabs.map((tab) => tab.label));
      expect(items.filter(hasBackground).map((item) => item.textContent)).toEqual([expected]);
    },
  );

  test('renders an empty list without selecting a tab', () => {
    const props = { tabs: [], value: binding };
    const spec = { root: 't', elements: { t: { type: 'Tabs', props } } };
    expect(render(spec)).not.toContain('role="tab"');
    const preview = renderToStaticMarkup(renderSpec(spec, {}, 688));
    expect(markupItems(preview, 'body > div > div > div')).toEqual([]);
  });
});

describe('repeat visibility', () => {
  const tasks = [
    { title: 'Done', done: true },
    { title: 'Write', done: false },
    { title: 'Read', done: false },
  ];
  const unfinished = { $item: 'done', eq: false };
  const list = {
    type: 'Card',
    props: { title: 'Tasks' },
    repeat: { statePath: '/tasks' },
    visible: unfinished,
    children: ['title'],
  };
  const title = { type: 'Text', props: { text: { $item: 'title' } } };

  function expectContent(spec: Spec, expected: string) {
    const content = (html: string) =>
      markupItems(html, 'body > *')
        .map((item) => item.textContent)
        .join('');
    expect(content(render(spec))).toBe(expected);
    expect(content(renderToStaticMarkup(renderSpec(spec, spec.state ?? {}, 688)))).toBe(expected);
  }

  test('shows unfinished tasks in source order after skipping the first task', () => {
    expectContent({ root: 'list', state: { tasks }, elements: { list, title } }, 'TasksWriteRead');
  });

  test.each([true, false])('gates the container when show is %s', (show) => {
    const visible = { $and: [{ $state: '/show' }, unfinished] };
    expectContent(
      { root: 'list', state: { tasks, show }, elements: { list: { ...list, visible }, title } },
      show ? 'TasksWriteRead' : '',
    );
  });

  test('keeps the card title when no items match', () => {
    expectContent(
      { root: 'list', state: { tasks: tasks.slice(0, 1) }, elements: { list, title } },
      'Tasks',
    );
  });

  const boundTitle = { type: 'Text', props: { text: { $bindItem: 'title' } } };

  test('keeps the original index and bound title after filtering by index', () => {
    expectContent(
      {
        root: 'list',
        state: { tasks },
        elements: {
          list: { ...list, visible: { $index: true, eq: 1 } },
          title: { ...boundTitle, visible: { $index: true, gt: 0 } },
        },
      },
      'TasksWrite',
    );
  });

  test('gates a nested repeat in the parent scope and binds to that task’s subtasks', () => {
    expectContent(
      {
        root: 'list',
        state: {
          tasks: [
            { done: true, expanded: true, subtasks: [{ title: 'Skipped' }] },
            { done: false, expanded: true, subtasks: [{ title: 'Draft' }] },
            { done: false, expanded: false, subtasks: [{ title: 'Hidden' }] },
          ],
        },
        elements: {
          list: { ...list, children: ['subtasks'] },
          subtasks: {
            type: 'Stack',
            props: {},
            repeat: { statePath: { $item: 'subtasks' } },
            visible: { $item: 'expanded' },
            children: ['title'],
          },
          title: boundTitle,
        },
      },
      'TasksDraft',
    );
  });
});
