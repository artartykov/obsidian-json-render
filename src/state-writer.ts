import type { StateStore } from '@json-render/core';
import { Component, type App, type MarkdownPostProcessorContext } from 'obsidian';
import { setStateInSource } from './state-source';

const WRITE_DELAY_MS = 500;

export class StateWriter extends Component {
  private timer: number | null = null;
  private dirty = false;

  constructor(
    private readonly app: App,
    private readonly ctx: MarkdownPostProcessorContext,
    private readonly el: HTMLElement,
    private readonly source: string,
    private readonly store: StateStore,
  ) {
    super();
  }

  onload(): void {
    this.register(
      this.store.subscribe(() => {
        this.dirty = true;
        this.schedule();
      }),
    );
    this.registerDomEvent(this.el, 'focusout', (event) => {
      if (this.dirty && isTextField(event.composedPath()[0] ?? null)) this.schedule();
    });
  }

  onunload(): void {
    this.cancel();
    void this.flush();
  }

  private schedule(): void {
    this.cancel();
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (!this.isTyping()) void this.flush();
    }, WRITE_DELAY_MS);
  }

  private cancel(): void {
    if (this.timer === null) return;
    window.clearTimeout(this.timer);
    this.timer = null;
  }

  private isTyping(): boolean {
    const outer = this.el.doc.activeElement;
    if (!outer || !this.el.contains(outer)) return false;
    let active: Element = outer;
    while (active.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return isTextField(active);
  }

  private async flush(): Promise<void> {
    if (!this.dirty) return;
    this.dirty = false;
    const section = this.ctx.getSectionInfo(this.el);
    const file = this.app.vault.getFileByPath(this.ctx.sourcePath);
    if (!section || !file) return;
    const state = this.store.getSnapshot();
    await this.app.vault.process(file, (data) => {
      const lines = data.split('\n');
      const body = lines.slice(section.lineStart + 1, section.lineEnd).join('\n');
      if (body !== this.source) return data;
      return [
        ...lines.slice(0, section.lineStart + 1),
        setStateInSource(body, state),
        ...lines.slice(section.lineEnd),
      ].join('\n');
    });
  }
}

function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof Node)) return false;
  return (
    target.instanceOf(HTMLTextAreaElement) ||
    (target.instanceOf(HTMLInputElement) && target.type === 'text')
  );
}
