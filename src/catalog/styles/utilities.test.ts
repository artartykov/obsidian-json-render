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

test('built colors follow inherited theme variables without overriding them', () => {
  expect(generated.includes(':host-context')).toBe(false);
  const palette = generated
    .replaceAll('color:rgb(from red r g b)', '')
    .replace(/#0000\b/g, 'transparent')
    .replaceAll('--tw-ring-offset-color:#fff', '')
    .replace(/@property --tw-ring-offset-color\{[^}]*initial-value:#fff\}/g, '');
  expect(
    palette.match(/\b(?:oklch|oklab|lab|lch|hsla?|rgba?|hwb|color)\(|#[\da-f]{3,8}\b/gi),
  ).toBeNull();
  const namedColors = palette.matchAll(
    /[;{](?:[\w-]*color|fill|stroke|background):([a-z]+)(?=[;}!])/gi,
  );
  for (const [, name] of namedColors) {
    expect(['currentcolor', 'inherit', 'initial', 'transparent']).toContain(name?.toLowerCase());
  }
  const inherited = new Set(
    [...source.matchAll(/var\((--(?!jr-)[\w-]+)/g)].map((match) => match[1]),
  );
  const declarations = [...generated.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]);
  expect(declarations.filter((name) => inherited.has(name))).toEqual([]);
  expect(
    generated.match(/\.bg-primary(?:,[^{}]+)?\{background-color:var\(--interactive-accent\)/),
  ).toBeTruthy();
});

test('compiled controls use inherited geometry and text interaction colors', () => {
  for (const [size, radius] of Object.entries({ sm: 's', md: 'm', lg: 'l', xl: 'xl' })) {
    expect(generated).toContain(`.rounded-${size}{border-radius:var(--radius-${radius})`);
  }
  for (const token of [
    'input-radius',
    'button-radius',
    'input-shadow',
    'tag-radius',
    'tag-padding-x',
    'tag-padding-y',
    'tag-color',
    'tag-background',
    'scrollbar-thumb-bg',
    'text-selection',
    'text-faint',
    'caret-color',
  ]) {
    expect(generated).toContain(`var(--${token}`);
  }
});
