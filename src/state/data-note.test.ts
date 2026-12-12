import { describe, expect, test } from 'vitest';
import { collectState, findJsonBlocks, readDataNote, writeDataNote } from './data-note';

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
      { before: 0, after: 2, open: 4, close: 6, body: '{ "todos": [] }' },
      {
        before: 2,
        after: 0,
        open: 12,
        close: 17,
        body: '{\n  "habits": ["read"],\n  "streak": 3\n}',
      },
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
    expect(findJsonBlocks(text)).toEqual([
      { before: 0, after: 0, open: 0, close: 3, body: '{ "a": "```" }\n```' },
    ]);
  });

  test('handles CRLF line endings', () => {
    expect(findJsonBlocks('```json\r\n{ "a": 1 }\r\n```\r\n')).toEqual([
      { before: 0, after: 0, open: 0, close: 2, body: '{ "a": 1 }\r' },
    ]);
  });
});

describe('readDataNote', () => {
  test('returns the values of each json block with its line', () => {
    expect(readDataNote(note)).toEqual({
      ok: true,
      blocks: [
        { before: 0, after: 2, line: 5, values: { todos: [] } },
        { before: 2, after: 0, line: 13, values: { habits: ['read'], streak: 3 } },
      ],
    });
  });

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
        { path: 'A.md', blocks: [{ before: 0, after: 0, line: 1, values: { todos: [] } }] },
        {
          path: 'B.md',
          blocks: [{ before: 0, after: 0, line: 3, values: { habits: [], streak: 1 } }],
        },
      ],
      ['draft'],
    );
    expect(result).toEqual({
      ok: true,
      values: { todos: [], habits: [], streak: 1 },
      owners: {
        todos: { path: 'A.md', block: 0, line: 1, before: 0, after: 0, blockCount: 1 },
        habits: { path: 'B.md', block: 0, line: 3, before: 0, after: 0, blockCount: 1 },
        streak: { path: 'B.md', block: 0, line: 3, before: 0, after: 0, blockCount: 1 },
      },
    });
  });

  test('rejects a key defined in two blocks of one note', () => {
    const result = collectState(
      [
        {
          path: 'A.md',
          blocks: [
            { before: 0, after: 0, line: 1, values: { habits: [] } },
            { before: 1, after: 0, line: 7, values: { habits: [] } },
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
        { path: 'A.md', blocks: [{ before: 0, after: 0, line: 1, values: { todos: [] } }] },
        { path: 'B.md', blocks: [{ before: 0, after: 0, line: 2, values: { todos: [] } }] },
      ],
      [],
    );
    expect(result.ok).toBe(false);
  });

  test("rejects a key defined both in a note and in the block's own state", () => {
    const result = collectState(
      [{ path: 'A.md', blocks: [{ before: 0, after: 0, line: 1, values: { todos: [] } }] }],
      ['todos'],
    );
    expect(result).toEqual({
      ok: false,
      errors: ['Key "todos" is defined in more than one place: this block\'s state, A.md line 1'],
    });
  });
});

describe('writeDataNote', () => {
  const destination = {
    path: 'Data.md',
    owners: {
      todos: { path: 'Data.md', before: 0, after: 2, blockCount: 2, block: 0, line: 5 },
      habits: { path: 'Data.md', before: 2, after: 0, blockCount: 2, block: 1, line: 13 },
      streak: { path: 'Data.md', before: 2, after: 0, blockCount: 2, block: 1, line: 13 },
    },
  };
  test('rejects the whole edit beside malformed JSON', () => {
    const text = note + '\n~~~json\n{bad}\n~~~';
    expect(writeDataNote(text, { streak: 4 }, destination)).toEqual({ accepted: false, text });
  });
  test('writes each key into its own block and leaves the rest of the note untouched', () => {
    const { text: result } = writeDataNote(note, { todos: [{ id: '1' }], streak: 4 }, destination);
    const read = readDataNote(result);
    expect(read.ok && read.blocks.map((block) => block.values)).toEqual([
      { todos: [{ id: '1' }] },
      { habits: ['read'], streak: 4 },
    ]);
    expect(result.startsWith('# Data\n\nSome text.\n\n```json\n')).toBe(true);
    expect(result).toContain('```js\nconst x = 1;\n```');
    expect(result).toContain('  "habits": ["read"],\n  "streak": 4\n}\n~~~');
  });

  test('ignores keys that no block owns', () => {
    expect(writeDataNote(note, { missing: 1 }, destination)).toEqual({
      accepted: false,
      text: note,
    });
  });

  test('leaves invalid blocks untouched', () => {
    const text = '```json\n{ "a": 1,, }\n```';
    expect(writeDataNote(text, { a: 2 }, destination)).toEqual({ accepted: false, text });
  });
});
