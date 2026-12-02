import type { Spec } from '@json-render/core';
import {
  Component,
  MarkdownRenderChild,
  setIcon,
  type App,
  type MarkdownPostProcessorContext,
} from 'obsidian';
import { DataSync } from './data-sync';
import { isOffered, offerHandoff, rememberView, takeHandoff } from './handoff';
import { InlineState } from './inline-state';
import { createLiveBlock, type LiveBlock } from './live-block';
import { parseSpec, structureErrors } from './spec';
import { StateWriter, type StateSnapshot, type StateTarget } from './state-writer';

export class JsonRenderBlock extends MarkdownRenderChild {
  private live: LiveBlock | null = null;
  private session: Component | null = null;

  constructor(
    private readonly app: App,
    private readonly source: string,
    containerEl: HTMLElement,
    private readonly ctx: MarkdownPostProcessorContext,
  ) {
    super(containerEl);
  }

  onload(): void {
    this.start();
  }

  onunload(): void {
    this.session = null;
    this.release();
  }

  private start(): void {
    const result = parseSpec(this.source);
    if (!result.ok) {
      this.renderErrors(result.errors);
      return;
    }

    rememberView(this.ctx.docId, this.containerEl);
    const session = this.addChild(new Component());
    this.session = session;
    const inline = result.spec.state ?? {};
    if (result.stateFrom.length === 0) {
      this.mount(session, result.spec, inline, null);
      return;
    }

    void this.mountWithData(session, result.spec, inline, result.stateFrom);
  }

  private async mountWithData(
    session: Component,
    spec: Spec,
    inline: StateSnapshot,
    stateFrom: string[],
  ): Promise<void> {
    const data = session.addChild(
      new DataSync(this.app, this.ctx.sourcePath, stateFrom, Object.keys(inline), () =>
        this.restart(session),
      ),
    );
    const loaded = await data.loadState();
    if (this.session !== session) return;
    if (!loaded.ok) {
      this.renderErrors(loaded.errors);
      return;
    }
    const state = { ...inline, ...loaded.values };
    const errors = structureErrors({ ...spec, state });
    if (errors.length > 0) this.renderErrors(errors);
    else this.mount(session, spec, state, data);
  }

  private restart(session: Component): void {
    if (this.session !== session) return;
    this.session = null;
    this.removeChild(session);
    this.release();
    this.containerEl.empty();
    this.start();
  }

  private mount(session: Component, spec: Spec, state: StateSnapshot, data: DataSync | null): void {
    const live =
      takeHandoff(this.ctx.sourcePath, this.source, this.ctx.docId) ??
      createLiveBlock(this.containerEl.doc, { ...spec, state });
    live.owner = this;
    this.live = live;
    this.containerEl.appendChild(live.host);
    data?.attach(live.store);
    const targets: StateTarget[] = [
      new InlineState(
        this.app,
        this.ctx,
        this.containerEl,
        this.source,
        spec.state ?? {},
        data?.keys ?? new Set(),
        (written) =>
          offerHandoff(this.ctx.sourcePath, written, this.ctx.docId, this.containerEl, live),
      ),
      ...(data ? [data] : []),
    ];
    session.addChild(new StateWriter(this.containerEl, live.store, targets));
  }

  private release(): void {
    const live = this.live;
    this.live = null;
    if (!live || live.owner !== this) return;
    live.owner = null;
    if (!isOffered(live)) live.destroy();
  }

  private renderErrors(errors: string[]): void {
    const callout = this.containerEl.createDiv({
      cls: 'callout json-render-error',
      attr: { 'data-callout': 'error' },
    });
    const title = callout.createDiv({ cls: 'callout-title' });
    setIcon(title.createDiv({ cls: 'callout-icon' }), 'zap');
    title.createDiv({ cls: 'callout-title-inner', text: 'Invalid json-render block' });
    const content = callout.createDiv({ cls: 'callout-content' });
    for (const error of errors) content.createDiv({ cls: 'json-render-error-detail', text: error });
  }
}
