import type { App, MarkdownPostProcessorContext, TFile } from 'obsidian';
import { findJsonBlocks } from './data-note';
import type { DataSync } from './data-sync';
import { setStateInSource } from './source';
import type { StateSnapshot, WriteResult } from './writer';

export function findSourceBlock(text: string, source: string, line?: number) {
  const matches = findJsonBlocks(text, 'json-render').filter((block) => block.body === source);
  if (line === undefined) return matches.length === 1 ? matches[0] : undefined;
  return matches.find((block) => block.open === line);
}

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

  private destination() {
    const section = this.ctx.getSectionInfo(this.el);
    if (section) this.lastLine = section.lineStart;
    const line = this.lastLine;
    const file = this.data.source;
    const currentBlock = (text: string) => {
      if (this.data.sourceErrors(text).length) return;
      const current = this.el.isConnected ? this.ctx.getSectionInfo(this.el) : null;
      if (current && current.lineStart !== line) return;
      const block = findSourceBlock(text, this.source, section && current ? line : undefined);
      return block?.open === line ? block : undefined;
    };
    const validate = async () => !!file && !!currentBlock(await this.app.vault.read(file));
    return { file, currentBlock, validate };
  }

  validate() {
    return this.destination().validate();
  }

  prepare(snapshot: StateSnapshot) {
    const { file, currentBlock, validate } = this.destination();
    const save = async (check: (file: TFile) => WriteResult): Promise<WriteResult> => {
      if (!this.isDirty(snapshot)) return 'accepted';
      if (!file) return 'rejected';
      const state = this.local(snapshot);
      let outcome: WriteResult = 'rejected';
      await this.app.vault.process(file, (data) => {
        const block = currentBlock(data);
        if (!block) return data;
        outcome = check(file);
        if (outcome !== 'accepted') return data;
        const lines = data.split('\n');
        const body = this.source;
        const updated = setStateInSource(body, state);
        if (updated === body) return data;
        this.persisted = state;
        this.source = updated;
        this.onWrite(updated);
        return [...lines.slice(0, block.open + 1), updated, ...lines.slice(block.close)].join('\n');
      });
      return outcome;
    };
    return { validate, save };
  }

  private local(snapshot: StateSnapshot): StateSnapshot {
    return Object.fromEntries(
      Object.entries(snapshot).filter(([key]) => !this.externalKeys.has(key)),
    );
  }
}
