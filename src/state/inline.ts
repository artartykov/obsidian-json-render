import type { App, MarkdownPostProcessorContext } from 'obsidian';
import { findJsonBlocks } from './data-note';
import type { DataSync } from './data-sync';
import { setStateInSource } from './source';
import type { StateSnapshot } from './writer';

export class InlineState {
  private lastLine: number | undefined;
  private readonly externalKeys: ReadonlySet<string>;

  constructor(
    private readonly app: App,
    private readonly ctx: MarkdownPostProcessorContext,
    private readonly el: HTMLElement,
    private source: string,
    private persisted: StateSnapshot,
    private readonly data: DataSync,
    private readonly onWrite: (source: string) => void,
  ) {
    this.externalKeys = data.keys;
    this.lastLine = ctx.getSectionInfo(el)?.lineStart;
  }

  isDirty(snapshot: StateSnapshot): boolean {
    return JSON.stringify(this.local(snapshot)) !== JSON.stringify(this.persisted);
  }

  prepare(snapshot: StateSnapshot) {
    const section = this.ctx.getSectionInfo(this.el);
    if (section) this.lastLine = section.lineStart;
    const line = this.lastLine;
    const file = this.data.source;
    const currentBlock = (text: string) => {
      if (!this.data.matchesSource(text)) return;
      const matches = findJsonBlocks(text, 'json-render').filter(
        (block) => block.body === this.source,
      );
      const current = this.el.isConnected ? this.ctx.getSectionInfo(this.el) : null;
      if (current && current.lineStart !== line) return;
      if ((!section || !current) && matches.length !== 1) return;
      return matches.find((block) => block.open === line);
    };
    const validate = async () => !!file && !!currentBlock(await this.app.vault.read(file));
    const save = async (canWrite: () => boolean) => {
      if (!this.isDirty(snapshot)) return true;
      if (line === undefined || !file) return false;
      const state = this.local(snapshot);
      let rejected = false;
      await this.app.vault.process(file, (data) => {
        const block = currentBlock(data);
        if (!block) {
          rejected = true;
          return data;
        }
        if (!canWrite()) return data;
        const lines = data.split('\n');
        const body = this.source;
        const updated = setStateInSource(body, state);
        if (updated === body) return data;
        this.persisted = state;
        this.source = updated;
        this.onWrite(updated);
        return [...lines.slice(0, block.open + 1), updated, ...lines.slice(block.close)].join('\n');
      });
      return !rejected;
    };
    return { validate, save };
  }

  private local(snapshot: StateSnapshot): StateSnapshot {
    return Object.fromEntries(
      Object.entries(snapshot).filter(([key]) => !this.externalKeys.has(key)),
    );
  }
}
