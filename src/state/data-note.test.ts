import { describe, expect, test } from 'vitest';
import {
  captureEdits,
  collectState,
  dataBaseline,
  findJsonBlocks,
  readDataNote,
  writeDataNote,
} from './data-note';

const note = [
  '# Data',
  '',
  'Some text.',
  '',
  '```json',
  '{ "todos": [] }',
  '```',
  '',
  '```js',
  'const x = 1;',
  '```',
  '',
  '~~~json',
  '{',
  '  "habits": ["read"],',
  '  "streak": 3',
  '}',
  '~~~',
].join('\n');

describe('findJsonBlocks', () => {
  test('finds only json fences, with backticks or tildes', () => {
    expect(findJsonBlocks(note)).toEqual([
      { open: 4, close: 6, body: '{ "todos": [] }' },
      { open: 12, close: 17, body: '{\n  "habits": ["read"],\n  "streak": 3\n}' },
    ]);
  });

  test('accepts extra words after the language', () => {
    expect(findJsonBlocks('```json todos\n{}\n```')).toHaveLength(1);
  });

  test('ignores json fences nested in another fence', () => {
    const text = ['````markdown', '```json', '{ "a": 1 }', '```', '````'].join('\n');
    expect(findJsonBlocks(text)).toEqual([]);
  });

  test('ignores an unclosed fence', () => {
    expect(findJsonBlocks('```json\n{ "a": 1 }')).toEqual([]);
  });

  test('needs a closing fence at least as long as the opening one', () => {
    const text = ['````json', '{ "a": "```" }', '```', '````'].join('\n');
    expect(findJsonBlocks(text)).toEqual([{ open: 0, close: 3, body: '{ "a": "```" }\n```' }]);
  });

  test('handles CRLF line endings', () => {
    expect(findJsonBlocks('```json\r\n{ "a": 1 }\r\n```\r\n')).toEqual([
      { open: 0, close: 2, body: '{ "a": 1 }\r' },
    ]);
  });
});

describe('readDataNote', () => {
  test('returns the values of each json block with its line', () => {
    expect(readDataNote(note)).toEqual({
      ok: true,
      blocks: [
        { line: 5, values: { todos: [] } },
        { line: 13, values: { habits: ['read'], streak: 3 } },
      ],
    });
  });

  test('accepts equivalent decimal notation and leaves quoted IDs as strings', () => {
    const text =
      '~~~json\n{"values":[0,0.1,1.0,10e-1,9007199254740992,-0,-1.20E+2,"9007199254740993"]}\n~~~';
    expect(readDataNote(text)).toEqual({
      ok: true,
      blocks: [
        {
          line: 1,
          values: { values: [0, 0.1, 1, 1, 9007199254740992, -0, -120, '9007199254740993'] },
        },
      ],
    });
  });

  test.each(['9007199254740993', '0.10000000000000001', '1e400', '1e-400'])(
    'rejects %s at its original path and line',
    (token) => {
      const text = ['# Data', '~~~json', '{"rows":[{},{"id":', token + '}]}', '~~~'].join('\r\n');
      expect(readDataNote(text)).toEqual({
        ok: false,
        errors: [
          'Number at ["rows",1,"id"] on line 4 cannot be represented without loss. Quote long IDs as strings, for example "9007199254740993".',
        ],
      });
    },
  );

  test('reports syntax errors with the line in the note', () => {
    const result = readDataNote('text\n\n```json\n{\n  "a": 1,\n}\n```');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.length).toBeGreaterThan(0);
    for (const error of result.errors) expect(error).toMatch(/^JSON syntax error: .* at line 6$/);
  });

  test('rejects a block that is not an object', () => {
    expect(readDataNote('```json\n[1, 2]\n```')).toEqual({
      ok: false,
      errors: ['json block at line 1 is not an object'],
    });
  });
});

describe('collectState', () => {
  test('merges keys from all blocks and notes and remembers their owners', () => {
    const result = collectState(
      [
        { path: 'A.md', blocks: [{ line: 1, values: { todos: [] } }] },
        { path: 'B.md', blocks: [{ line: 3, values: { habits: [], streak: 1 } }] },
      ],
      ['draft'],
    );
    expect(result).toEqual({
      ok: true,
      values: { todos: [], habits: [], streak: 1 },
      owners: { todos: 'A.md', habits: 'B.md', streak: 'B.md' },
    });
  });

  test('records JSON keys that share names with inherited properties', () => {
    const data = readDataNote('~~~json\n{"__proto__":1,"constructor":2}\n~~~');
    expect(data.ok).toBe(true);
    if (!data.ok) return;
    const state = collectState([{ path: 'A.md', blocks: data.blocks }], []);
    expect(state.ok && Object.keys(state.owners)).toEqual(['__proto__', 'constructor']);
    expect(state.ok && state.values['__proto__']).toBe(1);
  });

  test('rejects a key defined in two blocks of one note', () => {
    const result = collectState(
      [
        {
          path: 'A.md',
          blocks: [
            { line: 1, values: { habits: [] } },
            { line: 7, values: { habits: [] } },
          ],
        },
      ],
      [],
    );
    expect(result).toEqual({
      ok: false,
      errors: ['Key "habits" is defined in more than one place: A.md line 1, A.md line 7'],
    });
  });

  test('rejects a key defined in two notes', () => {
    const result = collectState(
      [
        { path: 'A.md', blocks: [{ line: 1, values: { todos: [] } }] },
        { path: 'B.md', blocks: [{ line: 2, values: { todos: [] } }] },
      ],
      [],
    );
    expect(result.ok).toBe(false);
  });

  test("rejects a key defined both in a note and in the block's own state", () => {
    const result = collectState(
      [{ path: 'A.md', blocks: [{ line: 1, values: { todos: [] } }] }],
      ['todos'],
    );
    expect(result).toEqual({
      ok: false,
      errors: ['Key "todos" is defined in more than one place: this block\'s state, A.md line 1'],
    });
  });
});

describe('writeDataNote', () => {
  const keys = ['todos', 'habits', 'streak'];

  test('writes each key into its current block and leaves the rest of the note untouched', () => {
    const changes = captureEdits(
      { todos: [{ id: '1' }], streak: 4 },
      new Map([
        ['todos', dataBaseline([])],
        ['streak', dataBaseline(3)],
      ]),
    );
    const result = writeDataNote(note, changes, keys);
    expect(result.accepted).toBe(true);
    const read = readDataNote(result.text);
    expect(read.ok && read.blocks.map((block) => block.values)).toEqual([
      { todos: [{ id: '1' }] },
      { habits: ['read'], streak: 4 },
    ]);
    expect(result.text.startsWith('# Data\n\nSome text.\n\n```json\n')).toBe(true);
    expect(result.text).toContain('```js\nconst x = 1;\n```');
    expect(result.text).toContain('  "habits": ["read"],\n  "streak": 4\n}\n~~~');
  });

  test('rejects a change to a key the note does not own', () => {
    expect(
      writeDataNote(
        note,
        captureEdits({ missing: 1 }, new Map([['missing', dataBaseline(0)]])),
        keys,
      ),
    ).toEqual({
      accepted: false,
      text: note,
    });
  });

  test.each([
    note + '\n~~~json\n{bad}\n~~~',
    note + '\n~~~json\n{"todos":[]}\n~~~',
    note + '\n~~~json\n{"new":3}\n~~~',
    note.replace('{ "todos": [] }', '{}'),
    '```json\n{ "a": 1,, }\n```',
  ])('rejects the entire edit for invalid JSON or changed keys in %s', (text) => {
    expect(
      writeDataNote(
        text,
        captureEdits({ streak: 4 }, new Map([['streak', dataBaseline(3)]])),
        keys,
      ),
    ).toEqual({
      accepted: false,
      text,
    });
  });
});

test.each([
  ['{"a":1,\n"\\u0061":2}', 'a'],
  ['{"a":[{"id":1,\n"id":1}]}', 'id'],
])('rejects duplicate data properties on read and write in %s', (body, key) => {
  const text = '# Data\n~~~json\n' + body + '\n~~~';
  expect(readDataNote(text)).toEqual({ ok: false, errors: [`Duplicate key "${key}" at line 4`] });
  const changes = captureEdits({ a: 3 }, new Map([['a', dataBaseline(2)]]));
  expect(writeDataNote(text, changes, ['a'])).toEqual({ accepted: false, text });
});

test('allows the same field in separate data rows', () => {
  expect(readDataNote('~~~json\n{"rows":[{"id":1},{"id":2}]}\n~~~').ok).toBe(true);
});
