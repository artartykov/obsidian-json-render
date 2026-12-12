import type { App, MarkdownPostProcessorContext } from 'obsidian';
import { findJsonBlocks } from './data-note';
import { propertyStateFrom, sourceStateFrom } from './state-from';
import { setStateInSource } from './source';
import type { StateSnapshot } from './writer';

export class InlineState {
  private readonly initialStateFromJson: string;

  constructor(
    private readonly app: App,
    private readonly ctx: MarkdownPostProcessorContext,
    private readonly el: HTMLElement,
    private readonly source: string,
    private persisted: StateSnapshot,
    private readonly externalKeys: ReadonlySet<string>,
    private readonly onWrite: (source: string) => void,
  ) {
    this.initialStateFromJson = JSON.stringify(propertyStateFrom(app, ctx.sourcePath));
  }

  isDirty(snapshot: StateSnapshot): boolean {
    return JSON.stringify(this.local(snapshot)) !== JSON.stringify(this.persisted);
  }

  prepare(snapshot: StateSnapshot, canWrite: () => boolean) {
    const section = this.ctx.getSectionInfo(this.el);
    const file = this.app.vault.getFileByPath(this.ctx.sourcePath);
    const matches = (text: string) =>
      section &&
      JSON.stringify(sourceStateFrom(text)) === this.initialStateFromJson &&
      findJsonBlocks(text, 'json-render').some(
        (block) =>
          block.open === section.lineStart &&
          block.close === section.lineEnd &&
          block.body === this.source,
      );
    const propertyMatches = () =>
      this.initialStateFromJson ===
      JSON.stringify(propertyStateFrom(this.app, this.ctx.sourcePath));
    const validate = async () =>
      !!file && propertyMatches() && !!matches(await this.app.vault.read(file));
    const save = async () => {
      if (!section || !file) return;
      const state = this.local(snapshot);
      await this.app.vault.process(file, (data) => {
        if (!canWrite() || !propertyMatches() || !matches(data)) return data;
        const lines = data.split('\n');
        const body = this.source;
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
    return { validate, save };
  }

  private local(snapshot: StateSnapshot): StateSnapshot {
    return Object.fromEntries(
      Object.entries(snapshot).filter(([key]) => !this.externalKeys.has(key)),
    );
  }
}
