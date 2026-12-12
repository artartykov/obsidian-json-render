import type { App, MarkdownPostProcessorContext, TFile } from 'obsidian';
import { findJsonBlocks } from './data-note';
import { propertyStateFrom, sourceStateFrom } from './state-from';
import { setStateInSource } from './source';
import type { StateSnapshot } from './writer';

export class InlineState {
  private readonly file: TFile | null;
  private lastLine: number | undefined;
  private readonly initialStateFromJson: string;

  constructor(
    private readonly app: App,
    private readonly ctx: MarkdownPostProcessorContext,
    private readonly el: HTMLElement,
    private source: string,
    private persisted: StateSnapshot,
    private readonly externalKeys: ReadonlySet<string>,
    private readonly onWrite: (source: string) => void,
  ) {
    this.file = app.vault.getFileByPath(ctx.sourcePath);
    this.lastLine = ctx.getSectionInfo(el)?.lineStart;
    this.initialStateFromJson = JSON.stringify(propertyStateFrom(app, ctx.sourcePath));
  }

  isDirty(snapshot: StateSnapshot): boolean {
    return JSON.stringify(this.local(snapshot)) !== JSON.stringify(this.persisted);
  }

  prepare(snapshot: StateSnapshot, canWrite: () => boolean) {
    const section = this.ctx.getSectionInfo(this.el);
    if (section) this.lastLine = section.lineStart;
    const detached = !section && !this.el.isConnected;
    const line = detached ? this.lastLine : section?.lineStart;
    const file = this.file;
    const sameFile = () => this.app.vault.getFileByPath(this.ctx.sourcePath) === file;
    const currentBlock = (text: string) => {
      if (!sameFile()) return;
      const property = propertyStateFrom(this.app, this.ctx.sourcePath);
      if (JSON.stringify(property) !== this.initialStateFromJson) return;
      if (JSON.stringify(sourceStateFrom(text)) !== this.initialStateFromJson) return;
      const matches = findJsonBlocks(text, 'json-render').filter(
        (block) => block.body === this.source,
      );
      if (detached && matches.length !== 1) return;
      return matches.find((block) => block.open === line);
    };
    const validate = async () =>
      !!file && sameFile() && !!currentBlock(await this.app.vault.read(file));
    const save = async (reject: () => void) => {
      if (!this.isDirty(snapshot)) return;
      if (line === undefined || !file || !sameFile()) return reject();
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
      if (rejected) reject();
    };
    return { validate, save };
  }

  private local(snapshot: StateSnapshot): StateSnapshot {
    return Object.fromEntries(
      Object.entries(snapshot).filter(([key]) => !this.externalKeys.has(key)),
    );
  }
}
