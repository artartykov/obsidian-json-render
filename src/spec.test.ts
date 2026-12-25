import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parseSpec, structureErrors } from './spec';

const single = (type: string, props: unknown) =>
  JSON.stringify({ root: 'a', state: { name: '' }, elements: { a: { type, props } } });

const stack = (children: string[], repeat?: unknown) => ({
  type: 'Stack',
  props: {},
  children,
  repeat,
});

describe('parseSpec', () => {
  test('accepts a valid spec and fills in missing children', () => {
    const result = parseSpec(single('Text', { text: 'Hello' }));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.spec.elements.a?.children).toEqual([]);
  });

  test('keeps state, event handlers and watchers', () => {
    const source = JSON.stringify({
      root: 'a',
      state: { done: true },
      elements: {
        a: {
          type: 'Button',
          props: { label: 'Go' },
          on: { press: { action: 'setState', params: { statePath: '/done', value: false } } },
          watch: { '/done': { action: 'setState', params: { statePath: '/x', value: 1 } } },
        },
      },
    });
    const result = parseSpec(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.spec.state).toEqual({ done: true });
    expect(result.spec.elements.a).toHaveProperty('on.press.action', 'setState');
    expect(result.spec.elements.a).toHaveProperty('watch');
  });

  test('reports JSON syntax errors with a line number', () => {
    const result = parseSpec('{\n  "root": "a",\n  "elements": {\n}');
    expect(result).toEqual({ ok: false, errors: [expect.stringMatching(/line 4$/)] });
  });

  test('reports each syntax error once', () => {
    const result = parseSpec('{ "root": "a", "elements": { ');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(new Set(result.errors).size).toBe(result.errors.length);
  });

  test('rejects comments', () => {
    expect(parseSpec('// note\n' + single('Text', { text: 'x' })).ok).toBe(false);
  });

  test('rejects unknown component types', () => {
    const result = parseSpec(single('Nope', {}));
    expect(result.ok).toBe(false);
  });

  test('rejects invalid prop values', () => {
    const result = parseSpec(single('Badge', { text: 'x', variant: 'neon' }));
    expect(result).toEqual({
      ok: false,
      errors: [expect.stringContaining('elements.a.props (Badge) variant:')],
    });
  });

  test('rejects malformed dates in Heatmap data and reversed Gantt tasks', () => {
    const heatmap = parseSpec(single('Heatmap', { data: [{ date: '2026-02-30', value: 1 }] }));
    expect(heatmap).toEqual({
      ok: false,
      errors: [expect.stringContaining('data.0.date: Expected a date as YYYY-MM-DD')],
    });
    const gantt = parseSpec(
      single('Gantt', { tasks: [{ label: 'A', start: '2026-03-10', end: '2026-03-01' }] }),
    );
    expect(gantt).toEqual({
      ok: false,
      errors: [expect.stringContaining('tasks.0.end: end must not be before start')],
    });
  });

  test('reports type and prop errors together, with readable option lists', () => {
    const source = JSON.stringify({
      root: 'a',
      elements: {
        a: { type: 'Stack', props: {}, children: ['b', 'c'] },
        b: { type: 'Badge', props: { text: 'x', variant: 'neon' } },
        c: { type: 'Nope', props: {} },
      },
    });
    const result = parseSpec(source);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual([
      expect.stringMatching(/^elements\.c\.type: .*"Card", "Stack"/),
      expect.stringMatching(/^elements\.b\.props \(Badge\) variant: /),
    ]);
  });

  test('lets nullable props be omitted and accepts className', () => {
    expect(parseSpec(single('Card', {})).ok).toBe(true);
    expect(parseSpec(single('Button', { label: 'Go', variant: null })).ok).toBe(true);
    expect(parseSpec(single('Stack', { className: 'my-snippet' })).ok).toBe(true);
  });

  test('rejects unknown props', () => {
    expect(parseSpec(single('Text', { text: 'x', colour: 'red' })).ok).toBe(false);
  });

  test('rejects missing required props', () => {
    expect(parseSpec(single('Progress', {})).ok).toBe(false);
  });

  test.each([
    [{ $staet: '/name' }, '$staet'],
    [{ $state: 1 }, '$state'],
    [{ $bindState: 'relative' }, '$bindState'],
    [{ $item: false }, '$item'],
    [{ $bindItem: 2 }, '$bindItem'],
    [{ $index: 42 }, '$index'],
    [{ $template: [] }, '$template'],
    [{ $cond: true, $then: 'yes' }, '$cond'],
    [{ $cond: { $index: 2 }, $then: 'a', $else: 'b' }, '$cond.$index'],
    [{ $cond: { $state: '/x', eq: { $state: 1 } }, $then: 'a', $else: 'b' }, '$cond.eq.$state'],
    [
      { $cond: { $or: [{ $state: '/x', eq: { $staet: '/y' } }] }, $then: 'a', $else: 'b' },
      '$cond.$or.0.eq.$staet',
    ],
    [{ $cond: { $state: '/x', eq: 1, neq: 2 }, $then: 'a', $else: 'b' }, '$cond.neq'],
    [{ $cond: true, $then: 'ok', $else: { $oops: true } }, '$else.$oops'],
    [{ $state: '/name', $index: true }, '$index'],
  ])('rejects malformed prop expression %j', (text, directive) => {
    const result = parseSpec(single('Text', { text }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join()).toContain('elements.a.props.text.' + directive);
  });

  test.each(['eq', 'neq'])('rejects arrays in %s comparisons', (operator) => {
    const text = {
      $cond: { $state: '/name', [operator]: [{ $staet: '/other' }] },
      $then: 'yes',
      $else: 'no',
    };
    const result = parseSpec(single('Text', { text }));
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(result.errors.join()).toContain(
        'elements.a.props.text.$cond.' + operator + '.0.$staet',
      );
  });

  test('accepts expressions in place of prop values', () => {
    expect(
      parseSpec(single('Input', { label: 'Name', name: 'name', value: { $bindState: '/name' } }))
        .ok,
    ).toBe(true);
    expect(parseSpec(single('Text', { text: { $state: '/name' } })).ok).toBe(true);
  });

  test('rejects references to missing elements', () => {
    const source = JSON.stringify({
      root: 'a',
      elements: { a: { type: 'Stack', props: {}, children: ['missing'] } },
    });
    expect(parseSpec(source).ok).toBe(false);
  });

  test.each([
    [{ a: stack(['a']) }, 'a → a'],
    [{ a: stack(['b']), b: stack(['a']) }, 'a → b → a'],
  ])('reports the cycle in %j', (elements, chain) => {
    expect(parseSpec(JSON.stringify({ root: 'a', elements }))).toEqual({
      ok: false,
      errors: [expect.stringContaining(chain)],
    });
  });

  test('allows separate branches to share a child', () => {
    const elements = { a: stack(['b', 'c']), b: stack(['d']), c: stack(['d']), d: stack([]) };
    expect(parseSpec(JSON.stringify({ root: 'a', elements })).ok).toBe(true);
  });

  test.each([
    [null, 'repeat'],
    [[], 'repeat'],
    [{}, 'repeat.statePath'],
    [{ statePath: 'tasks' }, 'repeat.statePath'],
    [{ statePath: { $item: 2 } }, 'repeat.statePath.$item'],
    [{ statePath: '/tasks', key: 2 }, 'repeat.key'],
  ] as const)('rejects malformed repeat %j', (repeat, field) => {
    const elements = {
      a: stack(['b'], { statePath: '/tasks', key: 'id' }),
      b: stack(['c'], repeat),
      c: stack([]),
    };
    expect(parseSpec(JSON.stringify({ root: 'a', elements }))).toEqual({
      ok: false,
      errors: [expect.stringContaining(`elements.b.${field}:`)],
    });
  });

  test('resolves nested repeats once external state is available', () => {
    const elements = {
      a: stack(['b'], { statePath: '/tasks', key: 'id' }),
      b: stack(['c'], { statePath: { $item: 'subtasks' } }),
      c: stack([]),
    };
    const result = parseSpec(
      JSON.stringify({ root: 'a', elements, stateFrom: ['Tasks'], state: {} }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const state = { tasks: [{ id: 'first', subtasks: [] }] };
    expect(structureErrors({ ...result.spec, state })).toEqual([]);
  });

  test('returns no data notes when stateFrom is absent', () => {
    const result = parseSpec(single('Text', { text: 'x' }));
    expect(result.ok && result.stateFrom).toEqual([]);
  });

  test('returns stateFrom separately from the spec', () => {
    const source = JSON.stringify({
      stateFrom: ['Tasks', 'Data/Habits.md'],
      root: 'a',
      elements: { a: { type: 'Text', props: { text: { $state: '/todos' } } } },
    });
    const result = parseSpec(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.stateFrom).toEqual(['Tasks', 'Data/Habits.md']);
    expect(result.spec).not.toHaveProperty('stateFrom');
  });

  test('leaves state-dependent checks to structureErrors', () => {
    const spec = {
      root: 'list',
      state: { draft: '' },
      elements: {
        list: { type: 'Stack', props: {}, repeat: { statePath: '/todos' }, children: ['item'] },
        item: { type: 'Text', props: { text: { $item: 'title' } } },
      },
    };
    const result = parseSpec(JSON.stringify(spec));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(structureErrors(result.spec)).toEqual([expect.stringContaining('"/todos"')]);
    expect(structureErrors({ ...result.spec, state: { draft: '', todos: [] } })).toEqual([]);
  });

  test.each([['Tasks'], [[]], [['Tasks', '']], [[1]]])('rejects stateFrom %j', (stateFrom) => {
    const source = JSON.stringify({
      stateFrom,
      root: 'a',
      elements: { a: { type: 'Text', props: { text: 'x' } } },
    });
    expect(parseSpec(source)).toEqual({
      ok: false,
      errors: ['stateFrom: expected an array of note names'],
    });
  });
});

test.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, 1e20])(
  'rejects invalid pagination value %s',
  (value) => {
    expect(parseSpec(single('Pagination', { totalPages: value })).ok).toBe(false);
    expect(parseSpec(single('Pagination', { totalPages: 8, page: value })).ok).toBe(false);
  },
);

test('requires a pagination total', () => {
  expect(parseSpec(single('Pagination', {})).ok).toBe(false);
  expect(parseSpec(single('Pagination', { totalPages: null })).ok).toBe(false);
});

test.each([0, -1, 1.5, 7, 1e20])('rejects invalid Grid columns %s', (columns) => {
  expect(parseSpec(single('Grid', { columns })).ok).toBe(false);
});

test.each([null, ['a', 'b'], 'text', 0, false])(
  'rejects inline state %j at its source line',
  (state) => {
    const source = `{
    "state": ${JSON.stringify(state)},
    "root":"a","elements":{"a":{"type":"Stack","props":{}}}}`;
    expect(parseSpec(source, 10)).toEqual({
      ok: false,
      errors: ['state: expected an object at line 11'],
    });
  },
);

test.each([
  '"root":"a",\n"root":"a","elements":{"a":{"type":"Stack","props":{}}}',
  '"root":"a","elements":{"a":{"type":"Text","props":{"text":"x",\n"\\u0074ext":"y"}}}',
  '"root":"a","elements":{"a":{"type":"Stack","props":{}}},"state":{"rows":[{"id":1,\n"id":2}]}',
])('rejects duplicate spec properties in %s', (body) => {
  expect(parseSpec('{' + body + '}', 7)).toEqual({
    ok: false,
    errors: [expect.stringMatching(/Duplicate key "(root|text|id)" at line 8/)],
  });
});

test.each([undefined, {}, { rows: [{ id: 1 }, { id: 2 }] }])('accepts state %j', (state) => {
  expect(parseSpec(JSON.stringify({ root: 'a', elements: { a: stack([]) }, state })).ok).toBe(true);
});

test('counts standalone carriage returns in duplicate locations', () => {
  expect(parseSpec('{"a":1,\r"a":2}', 10)).toEqual({
    ok: false,
    errors: ['Duplicate key "a" at line 11'],
  });
});

function expectErrorAt(source: string, path: string) {
  const result = parseSpec(source);
  expect(result.ok).toBe(false);
  if (!result.ok)
    expect(result.errors).toContainEqual(expect.stringContaining('elements.a.' + path + ':'));
}

const validate = { action: 'validateForm' };

test.each([
  [{ on: { press: { ...validate, confirm: {} } } }, 'on.press.confirm.message'],
  [{ watch: { '/x': { ...validate, confirm: {} } } }, 'watch./x.confirm.message'],
  [{ on: { press: { ...validate, onSuccess: { action: 'bad' } } } }, 'on.press.onSuccess.action'],
  [
    { on: { press: { ...validate, onSuccess: { ...validate, set: null } } } },
    'on.press.onSuccess.set',
  ],
  [{ watch: 'invalid' }, 'watch'],
  [{ on: [] }, 'on'],
  [{ on: { typo: validate } }, 'on.typo'],
  [{ watch: { name: validate } }, 'watch.name'],
  [{ on: { press: { action: 'bad' } } }, 'on.press.action'],
  [{ on: { press: [validate, { action: 'bad' }] } }, 'on.press.1.action'],
  [{ watch: { '/x': [validate, null] } }, 'watch./x.1'],
  [{ watch: { '/x': { action: 'bad' } } }, 'watch./x.action'],
] as const)('rejects invalid bindings %j', (bindings, path) => {
  const a = { type: 'Button', props: { label: 'Go' }, ...bindings };
  expectErrorAt(JSON.stringify({ root: 'a', elements: { a } }), path);
});

test.each([
  ['setState', undefined, 'params'],
  ['setState', { value: 1 }, 'params.statePath'],
  ['setState', { statePath: '/x' }, 'params.value'],
  ['pushState', { statePath: '/x' }, 'params.value'],
  ['pushState', { statePath: '/x', value: 0, clearStatePath: 'bad' }, 'params.clearStatePath'],
  [
    'pushState',
    { statePath: '/x', value: { title: { $state: 'bad' } } },
    'params.value.title.$state',
  ],
  ['removeState', { statePath: '/x' }, 'params.index'],
  ['removeState', { statePath: '/x', index: -1 }, 'params.index'],
  ['removeState', { statePath: '/x', index: { $template: '0' } }, 'params.index'],
  ['removeState', { statePath: '/x', index: { $item: 'index' } }, 'params.index'],
  ['validateForm', { statePath: { $template: '${}' } }, 'params.statePath'],
  ['validateForm', { statePath: { $index: true } }, 'params.statePath'],
  [
    'validateForm',
    { statePath: { $cond: true, $then: '/x', $else: { $index: true } } },
    'params.statePath.$else',
  ],
  ['removeState', { statePath: '/x', index: { nested: { $index: true } } }, 'params.index'],
  ['validateForm', null, 'params'],
  ['validateForm', { statePath: 'bad' }, 'params.statePath'],
] as const)('checks %s parameters %j', (action, params, path) => {
  const a = {
    type: 'Button',
    props: { label: 'Go' },
    watch: { '/x': [validate, { action, params }] },
  };
  expectErrorAt(JSON.stringify({ root: 'a', elements: { a } }), 'watch./x.1.' + path);
});

test.each([undefined, { other: { $state: '/password' } }])(
  'rejects unknown checks with args %j',
  (args) => {
    const checks = [{ type: 'requried', message: 'Required', args }];
    expectErrorAt(
      single('Input', { label: 'Name', name: 'name', value: { $bindState: '/name' }, checks }),
      'props.checks.0.type',
    );
  },
);

test('preserves the guide todo actions and project watcher', () => {
  const guide = readFileSync('docs/guide.template.md', 'utf8');
  function example(heading: string, language: string) {
    const section = guide.split('## ' + heading + '\n')[1]?.split('\n## ')[0];
    const body = section?.split('```' + language + '\n')[1]?.split('\n```')[0];
    if (!body) throw new Error('Missing ' + language + ' example in ' + heading);
    return body;
  }
  const todo = example('Events and actions', 'json-render');
  const watcher = example('Watchers', 'json');
  for (const source of [todo, '{"root":"project","elements":{"project":' + watcher + '}}']) {
    expect(parseSpec(source)).toMatchObject({ ok: true, spec: JSON.parse(source) as unknown });
  }
});

test('accepts ordered built-ins, falsy values and expression parameters', () => {
  const actions = [
    {
      action: 'removeState',
      params: { statePath: { $template: '/lists/${id}' }, index: { $index: true } },
    },
    validate,
    {
      ...validate,
      onSuccess: { action: 'pushState', params: { statePath: '/list', value: { id: '$id' } } },
    },
    { ...validate, confirm: { title: 'Review', message: 'Ready?' }, preventDefault: true },
    { action: 'validateForm', params: { statePath: '/result' } },
    ...[false, 0, '', null].map((value) => ({
      action: 'setState',
      params: { statePath: { $state: '/target' }, value },
    })),
    { action: 'removeState', params: { statePath: '/list', index: { $state: '/selection' } } },
  ];
  const a = {
    type: 'Button',
    props: { label: 'Go' },
    on: { press: actions },
    watch: { '/x': actions },
  };
  expect(parseSpec(JSON.stringify({ root: 'a', elements: { a } }))).toMatchObject({
    ok: true,
    spec: { elements: { a } },
  });
});

test('accepts the documented checks and aliases', () => {
  const checks = [
    'required',
    'email',
    'url',
    'numeric',
    'minLength',
    'maxLength',
    'min',
    'max',
    'pattern',
    'matches',
    'equalTo',
    'lessThan',
    'greaterThan',
    'requiredIf',
  ].map((type) => ({ type, message: 'Invalid' }));
  expect(
    parseSpec(
      single('Input', { name: 'name', label: 'Name', value: { $bindState: '/name' }, checks }),
    ).ok,
  ).toBe(true);
});
