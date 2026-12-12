import type { App, MarkdownPostProcessorContext, TFile } from 'obsidian';
import { findJsonBlocks } from './data-note';
import type { DataSync } from './data-sync';
import { setStateInSource } from './source';
import type { StateSnapshot, WriteResult } from './writer';

export class InlineSource {
  private lastKnownStartLine?: number;

  constructor(
    private readonly ctx: MarkdownPostProcessorContext,
    private readonly el: HTMLElement,
    public body: string,
  ) {}

  section() {
    const section = this.ctx.getSectionInfo(this.el);
    if (section) this.lastKnownStartLine = section.lineStart;
    return section;
  }

  capture() {
    const section = this.section();
    const line = this.lastKnownStartLine;
    return (text: string) => {
      if (line === undefined) return;
      const current = this.el.isConnected ? this.ctx.getSectionInfo(this.el) : null;
      if (current && current.lineStart !== line) return;
      const matches = findJsonBlocks(text, 'json-render').filter(
        (block) => block.body === this.body,
      );
      if (matches.length > 1 && (section?.text !== text || current?.text !== text)) return;
      return matches.find((block) => block.open === line);
    };
  }
}

export class InlineState {
  private readonly externalKeys: ReadonlySet<string>;

  constructor(
    private readonly app: App,
    private readonly source: InlineSource,
    private persisted: StateSnapshot,
    private readonly data: DataSync,
    private readonly onWrite: (source: string) => void,
  ) {
    this.externalKeys = data.keys;
  }

  isDirty(snapshot: StateSnapshot): boolean {
    return JSON.stringify(this.local(snapshot)) !== JSON.stringify(this.persisted);
  }

  private destination() {
    const locate = this.source.capture();
    const file = this.data.source;
    const currentBlock = (text: string) => {
      if (this.data.sourceErrors(text).length) return;
      return locate(text);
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
      let written: string | undefined;
      await this.data.process(
        file,
        (data) => {
          const block = currentBlock(data);
          if (!block) return data;
          outcome = check(file);
          if (outcome !== 'accepted') return data;
          const lines = data.split('\n');
          const body = block.body;
          const updated = setStateInSource(body, state);
          if (updated === body) return data;
          written = updated;
          return [...lines.slice(0, block.open + 1), updated, ...lines.slice(block.close)].join(
            '\n',
          );
        },
        () => {
          if (written !== undefined) {
            this.persisted = state;
            this.source.body = written;
            this.onWrite(written);
          }
        },
      );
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
