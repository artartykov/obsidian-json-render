import { describe, expect, test } from 'vitest';
import { parseSpec } from './spec';

const single = (type: string, props: unknown) =>
  JSON.stringify({ root: 'a', state: { name: '' }, elements: { a: { type, props } } });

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
});
