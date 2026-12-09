import type { MarkdownViewModeType } from 'obsidian';

export function shouldMountBlock(
  containingMode: MarkdownViewModeType | null,
  shownMode: MarkdownViewModeType | null,
): boolean {
  return containingMode === null || containingMode === shownMode;
}
