import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { utilityPatterns } from './utilities';

const read = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8');
const source = read('./tailwind.css');
const generated = read('./tailwind.generated.css');

function expand(pattern: string): string[] {
  const group = /\{([^{}]*)\}/.exec(pattern);
  if (!group) return [pattern];
  const before = pattern.slice(0, group.index);
  const after = pattern.slice(group.index + group[0].length);
  return (group[1] ?? '').split(',').flatMap((option) => expand(before + option + after));
}

function selectorFor(name: string): string {
  return `.${name.replace(/[^\w-]/g, (char) => `\\${char}`)}`;
}

describe('utility classes', () => {
  test('the stylesheet sources exactly the documented patterns', () => {
    const inline = [...source.matchAll(/@source inline\(['"]([^'"]+)['"]\);/g)].map(
      ([, pattern]) => pattern,
    );
    expect(inline).toEqual(utilityPatterns);
  });

  test('expands alternatives and optional variants', () => {
    expect(expand('{hover:,}bg-{a,b}/10')).toEqual([
      'hover:bg-a/10',
      'hover:bg-b/10',
      'bg-a/10',
      'bg-b/10',
    ]);
  });

  test.each(utilityPatterns.flatMap(expand))('%s is in the generated stylesheet', (name) => {
    const selector = selectorFor(name);
    const index = generated.indexOf(selector);
    expect(index).toBeGreaterThanOrEqual(0);
    expect(generated.charAt(index + selector.length)).toMatch(/[^\w-]/);
  });
});
