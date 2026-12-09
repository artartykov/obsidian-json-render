import type { MarkdownSectionInformation, MarkdownView, MarkdownViewModeType } from 'obsidian';

export function shownMode(tab: MarkdownView, path: string): MarkdownViewModeType | null {
  if (!tab.containerEl.isConnected || tab.file?.path !== path) return null;
  const mode = tab.getMode();
  return mode === 'source' && tab.getState().source === true ? null : mode;
}

export function shouldMountBlock(
  copy: MarkdownViewModeType | null,
  shown: MarkdownViewModeType | null,
): boolean {
  return copy === null || copy === shown;
}

export function isFreshSection(
  section: MarkdownSectionInformation,
  text: string,
  source: string,
): boolean {
  return (
    section.text === text &&
    text
      .split('\n')
      .slice(section.lineStart + 1, section.lineEnd)
      .join('\n') === source
  );
}
