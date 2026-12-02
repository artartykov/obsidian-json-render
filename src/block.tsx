import {
  MarkdownRenderChild,
  setIcon,
  type App,
  type MarkdownPostProcessorContext,
} from 'obsidian';
import { isOffered, offerHandoff, rememberView, takeHandoff } from './handoff';
import { createLiveBlock, type LiveBlock } from './live-block';
import { parseSpec } from './spec';
import { StateWriter } from './state-writer';

export class JsonRenderBlock extends MarkdownRenderChild {
  private live: LiveBlock | null = null;

  constructor(
    private readonly app: App,
    private readonly source: string,
    containerEl: HTMLElement,
    private readonly ctx: MarkdownPostProcessorContext,
  ) {
    super(containerEl);
  }

  onload(): void {
    const result = parseSpec(this.source);
    if (!result.ok) {
      this.renderErrors(result.errors);
      return;
    }

    rememberView(this.ctx.docId, this.containerEl);
    const live =
      takeHandoff(this.ctx.sourcePath, this.source, this.ctx.docId) ??
      createLiveBlock(this.containerEl.doc, result.spec);
    live.owner = this;
    this.live = live;
    this.containerEl.appendChild(live.host);
    this.addChild(
      new StateWriter(this.app, this.ctx, this.containerEl, this.source, live.store, {
        persisted: result.spec.state ?? {},
        onWrite: (written) =>
          offerHandoff(this.ctx.sourcePath, written, this.ctx.docId, this.containerEl, live),
      }),
    );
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

  onunload(): void {
    const live = this.live;
    this.live = null;
    if (!live || live.owner !== this) return;
    live.owner = null;
    if (!isOffered(live)) live.destroy();
  }
}
