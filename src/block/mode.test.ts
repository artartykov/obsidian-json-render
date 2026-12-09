import type { App, MarkdownViewModeType } from 'obsidian';
import { describe, expect, test } from 'vitest';
import { copyModeOf, isLiveCopy, shownModeOf } from './mode';

function element(classes: string[], parent: HTMLElement | null): HTMLElement {
  return {
    parentElement: parent,
    classList: { contains: (name: string) => classes.includes(name) },
  } as unknown as HTMLElement;
}

interface FakeLeaf {
  type?: string;
  mode?: MarkdownViewModeType;
  contains: (el: HTMLElement) => boolean;
}

function appWith(leaves: FakeLeaf[]): App {
  return {
    workspace: {
      iterateAllLeaves: (callback: (leaf: unknown) => void) => {
        for (const leaf of leaves)
          callback({
            view: {
              containerEl: { contains: leaf.contains },
              getMode: () => leaf.mode ?? 'source',
              getViewType: () => leaf.type ?? 'markdown',
            },
          });
      },
    },
  } as unknown as App;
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

describe('shownModeOf', () => {
  test('finds the mode through every leaf', () => {
    const copy = {} as HTMLElement;
    const app = appWith([
      { type: 'file-explorer', contains: () => true },
      { mode: 'preview', contains: (el) => el === copy },
    ]);

    expect(shownModeOf(app, copy)).toBe('preview');
  });

  test('returns null when no markdown leaf contains the copy', () => {
    const app = appWith([{ mode: 'preview', contains: () => false }]);

    expect(shownModeOf(app, {} as HTMLElement)).toBeNull();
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
