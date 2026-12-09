import { describe, expect, it } from 'vitest';
import { shouldMountBlock } from './shown-mode';

describe('shouldMountBlock', () => {
  it.each(['preview', 'source'] as const)('mounts a copy in the shown %s mode', (mode) => {
    expect(shouldMountBlock(mode, mode)).toBe(true);
  });

  it('keeps the editor copy inactive in reading view', () => {
    expect(shouldMountBlock('source', 'preview')).toBe(false);
  });

  it('keeps an embed inside hidden reading view inactive in Live Preview', () => {
    expect(shouldMountBlock('preview', 'source')).toBe(false);
  });

  it('mounts standalone copies outside a markdown tab', () => {
    expect(shouldMountBlock(null, null)).toBe(true);
  });
});
