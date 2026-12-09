import type { App, MarkdownView, MarkdownViewModeType } from 'obsidian';

export function isLiveCopy(
  copyMode: MarkdownViewModeType | null,
  shownMode: MarkdownViewModeType | null,
): boolean {
  return copyMode === null || shownMode === null || copyMode === shownMode;
}

export function copyModeOf(containerEl: HTMLElement): MarkdownViewModeType | null {
  let mode: MarkdownViewModeType | null = null;
  for (let el = containerEl.parentElement; el !== null; el = el.parentElement) {
    if (el.classList.contains('markdown-reading-view')) mode = 'preview';
    else if (el.classList.contains('markdown-source-view')) mode = 'source';
  }
  return mode;
}

export function shownModeOf(app: App, containerEl: HTMLElement): MarkdownViewModeType | null {
  for (const leaf of app.workspace.getLeavesOfType('markdown')) {
    if (!leaf.view.containerEl.contains(containerEl)) continue;
    return (leaf.view as MarkdownView).getMode();
  }
  return null;
}
