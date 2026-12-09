import { describe, expect, test } from 'vitest';
import { isLiveCopy } from './mode';

describe('isLiveCopy', () => {
  test('runs a copy in the shown mode', () => {
    expect(isLiveCopy('preview', 'preview')).toBe(true);
    expect(isLiveCopy('source', 'source')).toBe(true);
  });

  test('skips a copy in the hidden mode', () => {
    expect(isLiveCopy('preview', 'source')).toBe(false);
    expect(isLiveCopy('source', 'preview')).toBe(false);
  });

  test('skips an embed whose host mode is hidden', () => {
    const embedMode = 'source';
    const shownMode = 'preview';
    expect(isLiveCopy(embedMode, shownMode)).toBe(false);
  });

  test('runs a copy without a tab mode', () => {
    expect(isLiveCopy(null, 'preview')).toBe(true);
    expect(isLiveCopy('preview', null)).toBe(true);
    expect(isLiveCopy(null, null)).toBe(true);
  });
});
