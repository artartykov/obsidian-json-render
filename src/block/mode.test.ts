import { describe, expect, test } from 'vitest';
import { copyModeOf, isLiveCopy } from './mode';

function element(classes: string[], parent: HTMLElement | null): HTMLElement {
  return {
    parentElement: parent,
    classList: { contains: (name: string) => classes.includes(name) },
  } as unknown as HTMLElement;
}

describe('isLiveCopy', () => {
  test('runs a copy in the shown mode', () => {
    expect(isLiveCopy('preview', 'preview')).toBe(true);
    expect(isLiveCopy('source', 'source')).toBe(true);
  });

  test('skips a copy in the hidden mode', () => {
    expect(isLiveCopy('preview', 'source')).toBe(false);
    expect(isLiveCopy('source', 'preview')).toBe(false);
  });

  test('runs a copy without a tab mode', () => {
    expect(isLiveCopy(null, 'preview')).toBe(true);
    expect(isLiveCopy('preview', null)).toBe(true);
    expect(isLiveCopy(null, null)).toBe(true);
  });
});

describe('copyModeOf', () => {
  test('finds the mode around a tab copy', () => {
    expect(copyModeOf(element([], element(['markdown-reading-view'], null)))).toBe('preview');
    expect(copyModeOf(element([], element(['markdown-source-view'], null)))).toBe('source');
  });

  test('gives a nested embed the mode of its host tab', () => {
    const source = element(['markdown-source-view'], null);
    const reading = element(['markdown-reading-view'], source);
    const embed = element([], reading);

    expect(copyModeOf(embed)).toBe('source');
    expect(isLiveCopy(copyModeOf(embed), 'preview')).toBe(false);
  });

  test('returns null without a tab mode', () => {
    expect(copyModeOf(element([], null))).toBeNull();
  });
});
