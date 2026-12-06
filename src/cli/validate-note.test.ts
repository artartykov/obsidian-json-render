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
