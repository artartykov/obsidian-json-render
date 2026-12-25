import { describe, expect, test } from 'vitest';
import { validateNote } from './validate-note';

const block = (body: string) => ['```json-render', body, '```'].join('\n');
const valid = JSON.stringify({
  root: 'a',
  elements: { a: { type: 'Text', props: { text: 'Hi' } } },
});

describe('validateNote', () => {
  test('reports each json-render block with its opening line', () => {
    const note = ['# Note', '', block(valid), '', block(valid)].join('\n');
    expect(validateNote(note)).toEqual([
      { line: 3, errors: [] },
      { line: 7, errors: [] },
    ]);
  });

  test('identifies the block containing a child cycle', () => {
    const elements = { a: { type: 'Stack', props: {}, children: ['a'] } };
    const note = [block(valid), block(JSON.stringify({ root: 'a', elements }))].join('\n');
    expect(validateNote(note)).toEqual([
      { line: 1, errors: [] },
      { line: 4, errors: [expect.stringContaining('a → a')] },
    ]);
  });

  test('ignores other code blocks', () => {
    expect(validateNote(['```json', '{ "a": 1 }', '```'].join('\n'))).toEqual([]);
  });

  test('reports syntax errors with note line numbers', () => {
    const note = ['# Note', block('{\n  "root": "a"\n  "elements": {}\n}')].join('\n');
    expect(validateNote(note)).toEqual([
      { line: 2, errors: [expect.stringMatching(/at line 5$/)] },
    ]);
  });

  test('reports spec errors', () => {
    const body = JSON.stringify({ root: 'a', elements: { a: { type: 'Txt', props: {} } } });
    const [report] = validateNote(block(body));
    expect(report?.errors).toEqual([expect.stringContaining('elements.a.type')]);
  });
});

function repeatBlock(state?: object) {
  const list = { type: 'Stack', props: {}, children: ['item'], repeat: { statePath: '/todos' } };
  const item = { type: 'Text', props: { text: 'Item' } };
  return block(JSON.stringify({ root: 'list', elements: { list, item }, state }));
}

test('checks self-contained repeats even when state is omitted', () => {
  const note = [undefined, {}, { todos: true }, { todos: [] }, { todos: ['one'] }]
    .map((state) => repeatBlock(state))
    .join('\n');
  const mismatch: unknown = expect.stringContaining('/todos');
  expect(validateNote(note)).toEqual([
    { line: 1, errors: [mismatch] },
    { line: 4, errors: [mismatch] },
    { line: 7, errors: [mismatch] },
    { line: 10, errors: [] },
    { line: 13, errors: [] },
  ]);
});

test.each(['property', 'block'])(
  'defers only external repeat paths declared by the %s',
  (source) => {
    const header = source === 'property' ? '---\nstateFrom: ["[[Data]]"]\n---\n' : '';
    const stateFrom = source === 'block' ? ['Data'] : undefined;
    const list = (statePath: string) => ({
      type: 'Stack',
      props: {},
      children: ['item'],
      repeat: { statePath },
    });
    const elements = {
      root: { type: 'Stack', props: {}, children: ['local', 'remote'] },
      local: list('/board/todos'),
      remote: list('/other'),
      item: { type: 'Text', props: { text: 'Item' } },
    };
    function errors(state?: object) {
      const body = JSON.stringify({ root: 'root', elements, state, stateFrom });
      return validateNote(header + block(body))[0]?.errors;
    }
    expect(errors()).toEqual([]);
    expect(errors({ board: {} })).toEqual([expect.stringContaining('/board/todos')]);
    expect(errors({ board: { todos: true } })).toEqual([expect.stringContaining('/board/todos')]);
    expect(errors({ board: { todos: [] } })).toEqual([]);
  },
);
