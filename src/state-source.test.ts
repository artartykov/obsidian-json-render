import { describe, expect, test } from 'vitest';
import { setStateInSource } from './state-source';

describe('setStateInSource', () => {
  test('replaces an existing state and keeps the rest untouched', () => {
    const source = '{\n  "root": "a",\n  "state": { "done": false },\n  "elements": {}\n}';
    const result = setStateInSource(source, { done: true });
    expect(JSON.parse(result)).toEqual({ root: 'a', state: { done: true }, elements: {} });
    expect(result.startsWith('{\n  "root": "a",\n')).toBe(true);
    expect(result.endsWith('\n  "elements": {}\n}')).toBe(true);
  });

  test('adds state when the spec has none', () => {
    const source = '{\n  "root": "a",\n  "elements": {}\n}';
    expect(JSON.parse(setStateInSource(source, { name: 'x' }))).toEqual({
      root: 'a',
      elements: {},
      state: { name: 'x' },
    });
  });

  test('follows tab indentation', () => {
    const source = '{\n\t"root": "a",\n\t"elements": {}\n}';
    expect(setStateInSource(source, { n: 1 })).toContain('\n\t"state": {\n\t\t"n": 1\n\t}');
  });

  test('follows four-space indentation', () => {
    const source = '{\n    "root": "a",\n    "elements": {}\n}';
    expect(setStateInSource(source, { n: 1 })).toContain('\n    "state": {\n        "n": 1\n    }');
  });
});
