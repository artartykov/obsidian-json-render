import type { MarkdownViewModeType } from 'obsidian';
import { expect, test, vi } from 'vitest';
import { offerHandoff, takeHandoff, type CopyRef, type Placement } from './handoff';
import type { LiveBlock } from './live-block';

vi.stubGlobal('window', { setTimeout: () => 1, clearTimeout: () => {} });

function live(): LiveBlock {
  return { owner: null, destroyed: false, destroy(): void {} } as unknown as LiveBlock;
}

function placement(view: HTMLElement | null, mode: MarkdownViewModeType = 'source'): Placement {
  return { view, mode, fromEditor: true };
}

function copy(
  view: HTMLElement | null,
  docId: string,
  mode: MarkdownViewModeType = 'source',
): CopyRef {
  return {
    sourcePath: 'note.md',
    source: 'block',
    docId,
    section: 0,
    placement: placement(view, mode),
  };
}

test('does not hand a live to a copy in another view', () => {
  const origin = {} as HTMLElement;
  const other = {} as HTMLElement;
  const offered = live();
  offerHandoff(copy(origin, 'origin'), offered);

  expect(takeHandoff(copy(other, 'other'))).toBeNull();
  expect(takeHandoff(copy(origin, 'origin'))).toBe(offered);
});
