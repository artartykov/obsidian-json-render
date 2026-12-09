import { describe, expect, it } from 'vitest';
import { matchesModeKey, type ModeKey } from './handoff';
import { isFreshSection, shouldMountBlock } from './mode';

describe('isFreshSection', () => {
  const body = ['{', '  "root": "text"', '}'].join('\n');
  const fence = ['```json-render', body, '```'].join('\n');
  const text = ['# Note', '', fence, ''].join('\n');
  const section = { text, lineStart: 2, lineEnd: 6 };

  it('accepts the current fence with its exact multiline source', () => {
    expect(isFreshSection(section, text, body)).toBe(true);
  });

  it('rejects a stale note snapshot even when the fence body is unchanged', () => {
    expect(isFreshSection(section, text.replace('# Note', '# Edited'), body)).toBe(false);
  });

  it('rejects a stale processor source even when the note snapshot is current', () => {
    expect(isFreshSection(section, text, body.replace('"text"', '"old"'))).toBe(false);
  });

  it('rejects a section with different fence boundaries', () => {
    expect(isFreshSection({ ...section, lineEnd: 5 }, text, body)).toBe(false);
  });
});

describe('matchesModeKey', () => {
  const tab = {} as ModeKey['tab'];
  const key = { tab, path: 'Note.md', line: 2, source: '{"root":"text"}' };

  it('matches copies of the same fence in the same tab and note', () => {
    expect(matchesModeKey(key, { ...key })).toBe(true);
  });

  it.each([
    ['a different tab', { tab: {} as ModeKey['tab'] }],
    ['a different note in the same tab', { path: 'Other.md' }],
    ['an identical fence at a different line', { line: 8 }],
    ['a different source at the same line', { source: '{"root":"updated"}' }],
  ] as const)('rejects %s', (_name, change) => {
    expect(matchesModeKey(key, { ...key, ...change })).toBe(false);
  });
});

describe('shouldMountBlock', () => {
  it.each(['preview', 'source'] as const)('mounts the shown %s copy', (mode) => {
    expect(shouldMountBlock(mode, mode)).toBe(true);
  });

  it('keeps a Live Preview copy inactive in Reading View', () => {
    expect(shouldMountBlock('source', 'preview')).toBe(false);
  });

  it('keeps an embed inside hidden Reading View inactive in Live Preview', () => {
    expect(shouldMountBlock('preview', 'source')).toBe(false);
  });

  it('keeps a tab copy inactive when no rendering mode is shown', () => {
    expect(shouldMountBlock('source', null)).toBe(false);
  });

  it('mounts a standalone copy outside a Markdown tab', () => {
    expect(shouldMountBlock(null, null)).toBe(true);
  });
});
