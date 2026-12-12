import type { MarkdownView } from 'obsidian';
import { describe, expect, it } from 'vitest';
import { matchesHandoffKey, type ModeKey } from './handoff';
import { isFreshSection, isTopLevelFence, shouldMountBlock, shownMode } from './mode';

const testFile = (path: string) => ({ path }) as ModeKey['file'];

describe('isTopLevelFence', () => {
  it.each([
    ['```json-render', true],
    ['~~~json-render', true],
    ['> ```json-render', false],
    ['  ```json-render', false],
    ['- ~~~json-render', false],
    ['> [!note]', false],
  ])('checks the opener at the section line for %j', (opener, expected) => {
    const section = {
      text: ['```json-render', '```', opener].join('\n'),
      lineStart: 2,
      lineEnd: 4,
    };
    expect(isTopLevelFence(section)).toBe(expected);
  });

  it('requires section information to establish a top-level fence', () => {
    expect(isTopLevelFence(null)).toBe(false);
  });
});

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

describe('matchesHandoffKey', () => {
  const tab = {} as ModeKey['tab'];
  const key = { tab, file: testFile('Note.md'), line: 2, text: 'note', source: '{"root":"text"}' };

  it('matches copies of the same fence in the same tab and note', () => {
    expect(matchesHandoffKey(key, { ...key })).toBe(true);
  });

  it('rejects a different fence shifted onto the offered line by a shorter body', () => {
    const fence = '~~~json-render\n' + key.source + '\n~~~';
    const before = {
      ...key,
      line: 6,
      text: [fence.replace(key.source, '{\n"root":\n"text"\n}'), fence, fence].join('\n'),
    };
    expect(matchesHandoffKey(before, { ...before, text: [fence, fence, fence].join('\n') })).toBe(
      false,
    );
  });

  it.each([
    ['a different tab', { tab: {} as ModeKey['tab'] }],
    ['a different file at the same path', { file: testFile('Note.md') }],
    ['an identical fence at a different line', { line: 8 }],
    ['a different source at the same line', { source: '{"root":"updated"}' }],
  ] as const)('rejects %s', (_name, change) => {
    expect(matchesHandoffKey(key, { ...key, ...change })).toBe(false);
  });
});

describe('shownMode', () => {
  it('keeps the mode after a rename and clears it after navigation', () => {
    const file = testFile('Note.md');
    const tab = {
      file,
      containerEl: { isConnected: true },
      getMode: () => 'preview',
    } as unknown as MarkdownView;

    file.path = 'Folder/Renamed.md';
    expect(shownMode(tab, file)).toBe('preview');

    tab.file = testFile('Folder/Renamed.md');
    expect(shownMode(tab, file)).toBeNull();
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
