import type {
  MarkdownSectionInformation,
  MarkdownView,
  MarkdownViewModeType,
  TFile,
} from 'obsidian';

export function shownMode(tab: MarkdownView, file: TFile): MarkdownViewModeType | null {
  if (!tab.containerEl.isConnected || tab.file !== file) return null;
  const mode = tab.getMode();
  return mode === 'source' && tab.getState().source === true ? null : mode;
}

export function shouldMountBlock(
  copy: MarkdownViewModeType | null,
  shown: MarkdownViewModeType | null,
): boolean {
  return copy === null || copy === shown;
}

export function isTopLevelFence(section: MarkdownSectionInformation | null): boolean {
  if (!section) return false;
  const opener = section.text.split('\n')[section.lineStart] ?? '';
  return opener.startsWith('```') || opener.startsWith('~~~');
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
