import type { App, MarkdownPostProcessorContext, MarkdownSectionInformation } from 'obsidian';
import { relocateBlockSection, sectionBody } from './block-section';
import { setStateInSource } from './source';
import type { StateSnapshot, StateTarget } from './writer';

interface InlineLocation {
  readonly ctx: MarkdownPostProcessorContext;
  readonly container: HTMLElement;
  readonly renderedSource: string;
}

export class InlineState implements StateTarget {
  private lastSection: MarkdownSectionInformation | null = null;
  persistedSource: string;

  constructor(
    private readonly app: App,
    private location: InlineLocation,
    private persisted: StateSnapshot,
    private externalKeys: ReadonlySet<string>,
    private readonly onWrite: () => void,
  ) {
    this.persistedSource = location.renderedSource;
    this.captureSection();
  }

  get persistedKeys(): string[] {
    return Object.keys(this.persisted);
  }

  get section(): MarkdownSectionInformation | null {
    this.captureSection();
    return this.lastSection;
  }

  move(location: InlineLocation): void {
    this.location = location;
    this.captureSection();
  }

  excludeExternalKeys(keys: ReadonlySet<string>): void {
    this.externalKeys = new Set([...this.externalKeys, ...keys]);
  }

  isDirty(snapshot: StateSnapshot): boolean {
    return JSON.stringify(this.local(snapshot)) !== JSON.stringify(this.persisted);
  }

  async write(snapshot: StateSnapshot, canWrite: () => boolean): Promise<void> {
    const file = this.app.vault.getFileByPath(this.location.ctx.sourcePath);
    if (!file) return;
    this.captureSection();
    const state = this.local(snapshot);
    await this.app.vault.process(file, (data) => {
      if (!canWrite()) return data;
      const previous = this.section;
      if (!previous) return data;
      const section = relocateBlockSection(previous, this.persistedSource, data);
      if (!section) return data;
      const lines = data.split('\n');
      const { lineStart, lineEnd } = section;
      const updated = setStateInSource(this.persistedSource, state);
      if (updated === this.persistedSource) return data;
      const note = [...lines.slice(0, lineStart + 1), updated, ...lines.slice(lineEnd)].join('\n');
      this.persisted = state;
      this.persistedSource = updated;
      this.lastSection = {
        text: note,
        lineStart,
        lineEnd: lineStart + updated.split('\n').length + 1,
      };
      this.onWrite();
      return note;
    });
  }

  private captureSection(): void {
    const { ctx, container } = this.location;
    const section = ctx.getSectionInfo(container);
    if (!section) return;
    if (sectionBody(section) !== this.persistedSource) return;
    const previous = this.lastSection;
    if (
      !previous ||
      relocateBlockSection(previous, this.persistedSource, section.text)?.lineStart ===
        section.lineStart
    )
      this.lastSection = section;
  }

  private local(snapshot: StateSnapshot): StateSnapshot {
    return Object.fromEntries(
      Object.entries(snapshot).filter(([key]) => !this.externalKeys.has(key)),
    );
  }
}
