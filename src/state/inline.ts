import type { App, MarkdownPostProcessorContext } from 'obsidian';
import { setStateInSource } from './source';
import type { StateSnapshot } from './writer';

export class InlineState {
  constructor(
    private readonly app: App,
    private readonly ctx: MarkdownPostProcessorContext,
    private readonly el: HTMLElement,
    private readonly source: string,
    private persisted: StateSnapshot,
    private readonly externalKeys: ReadonlySet<string>,
    private readonly onWrite: (source: string) => void,
  ) {}

  isDirty(snapshot: StateSnapshot): boolean {
    return JSON.stringify(this.local(snapshot)) !== JSON.stringify(this.persisted);
  }

  prepare(snapshot: StateSnapshot, canWrite: () => boolean) {
    const section = this.ctx.getSectionInfo(this.el);
    const file = this.app.vault.getFileByPath(this.ctx.sourcePath);
    return async () => {
      if (!section || !file) return;
      const state = this.local(snapshot);
      await this.app.vault.process(file, (data) => {
        if (!canWrite()) return data;
        const lines = data.split('\n');
        const body = lines.slice(section.lineStart + 1, section.lineEnd).join('\n');
        if (body !== this.source) return data;
        const updated = setStateInSource(body, state);
        if (updated === body) return data;
        this.persisted = state;
        this.onWrite(updated);
        return [
          ...lines.slice(0, section.lineStart + 1),
          updated,
          ...lines.slice(section.lineEnd),
        ].join('\n');
      });
    };
  }

  private local(snapshot: StateSnapshot): StateSnapshot {
    return Object.fromEntries(
      Object.entries(snapshot).filter(([key]) => !this.externalKeys.has(key)),
    );
  }
}
