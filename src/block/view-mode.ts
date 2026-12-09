import { MarkdownView, type App, type MarkdownViewModeType, type TFile } from 'obsidian';

export interface BlockView {
  readonly tab: MarkdownView;
  readonly file: TFile | null;
  readonly mode: MarkdownViewModeType;
  readonly embedded: boolean;
}

export function blockView(app: App, container: HTMLElement): BlockView | null {
  const modeEl = container.closest<HTMLElement>(
    '.view-content > .markdown-reading-view, .view-content > .markdown-source-view',
  );
  if (!modeEl) return null;
  for (const { view } of app.workspace.getLeavesOfType('markdown')) {
    if (!(view instanceof MarkdownView) || view.contentEl !== modeEl.parentElement) continue;
    const embed = container.closest('.internal-embed, .markdown-embed');
    return {
      tab: view,
      file: view.file,
      mode: modeEl.hasClass('markdown-reading-view') ? 'preview' : 'source',
      embedded: !!embed && modeEl.contains(embed),
    };
  }
  return null;
}

interface ModeListener {
  hide(): void;
  show(): void;
}

interface ModeWatcher {
  readonly listeners: Set<ModeListener>;
  readonly observer: MutationObserver;
  mode: MarkdownViewModeType;
}

const watchers = new WeakMap<MarkdownView, ModeWatcher>();

export function watchMode(tab: MarkdownView, listener: ModeListener): () => void {
  const watcher = watchers.get(tab) ?? createWatcher(tab);
  watcher.listeners.add(listener);
  if (!updateMode(tab, watcher)) listener.show();
  return () => {
    watcher.listeners.delete(listener);
    if (watcher.listeners.size > 0) return;
    watcher.observer.disconnect();
    watchers.delete(tab);
  };
}

function createWatcher(tab: MarkdownView): ModeWatcher {
  const watcher: ModeWatcher = {
    listeners: new Set(),
    observer: new MutationObserver(() => updateMode(tab, watcher)),
    mode: tab.getMode(),
  };
  watcher.observer.observe(tab.containerEl, { attributeFilter: ['data-mode'] });
  watchers.set(tab, watcher);
  return watcher;
}

function updateMode(tab: MarkdownView, watcher: ModeWatcher): boolean {
  const mode = tab.getMode();
  if (mode === watcher.mode) return false;
  watcher.mode = mode;
  for (const listener of watcher.listeners) listener.hide();
  for (const listener of watcher.listeners) listener.show();
  return true;
}
