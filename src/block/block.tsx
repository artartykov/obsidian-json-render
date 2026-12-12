import type { Spec } from '@json-render/core';
import {
  Component,
  MarkdownRenderChild,
  MarkdownView,
  setIcon,
  type App,
  type MarkdownPostProcessorContext,
  type MarkdownViewModeType,
  type TFile,
} from 'obsidian';
import { findJsonBlocks, sameOwners } from '../state/data-note';
import { DataSync } from '../state/data-sync';
import {
  closeModeOffers,
  isOffered,
  offerHandoff,
  offerMode,
  rememberView,
  takeHandoff,
  takeMode,
  type ModeHandoff,
  type ModeKey,
} from './handoff';
import { InlineSource, InlineState } from '../state/inline';
import { createLiveBlock } from './live-block';
import { isFreshSection, isTopLevelFence, shouldMountBlock, shownMode } from './mode';
import { parseSpec, structureErrors } from '../spec';
import { linkPath } from '../state/state-from';
import { StateWriter, type StateSnapshot } from '../state/writer';

export class JsonRenderBlock extends MarkdownRenderChild {
  private static readonly copies = new Set<JsonRenderBlock>();
  private view?: { tab: MarkdownView; mode: MarkdownViewModeType; file: TFile; direct: boolean };
  private handoff?: ModeHandoff;
  private writer?: StateWriter;
  private data?: DataSync;
  private readonly source: InlineSource;
  private session: Component | null = null;

  constructor(
    private readonly app: App,
    source: string,
    containerEl: HTMLElement,
    private readonly ctx: MarkdownPostProcessorContext,
  ) {
    super(containerEl);
    this.source = new InlineSource(ctx, containerEl, source);
  }

  static reconcile(this: void): void {
    closeModeOffers();
    for (const copy of JsonRenderBlock.copies) if (!copy.isShown()) copy.stop();
    for (const copy of JsonRenderBlock.copies) if (copy.isShown()) copy.start();
  }

  onload(): void {
    if (this.containerEl.isConnected) this.connect();
    else this.register(this.containerEl.onNodeInserted(() => this.connect(), true));
  }

  onunload(): void {
    JsonRenderBlock.copies.delete(this);
    this.stop();
    closeModeOffers();
  }

  private connect(): void {
    const section = this.source.section();
    const root = this.containerEl.closest(
      '.view-content > :is(.markdown-reading-view, .markdown-source-view)',
    );
    const tab = this.app.workspace
      .getLeavesOfType('markdown')
      .find(
        ({ view }) => view instanceof MarkdownView && view.contentEl === root?.parentElement,
      )?.view;
    if (tab instanceof MarkdownView && tab.file && root) {
      const sourceFile = this.app.vault.getFileByPath(this.ctx.sourcePath);
      this.view = {
        tab,
        file: tab.file,
        mode: root.hasClass('markdown-reading-view') ? 'preview' : 'source',
        direct:
          (sourceFile === null || sourceFile === tab.file) &&
          !this.containerEl.closest('.internal-embed, .markdown-embed') &&
          isTopLevelFence(section),
      };
    }
    JsonRenderBlock.copies.add(this);
    JsonRenderBlock.reconcile();
  }

  private get shownMode(): MarkdownViewModeType | null {
    return this.view ? shownMode(this.view.tab, this.view.file) : null;
  }

  private isShown(): boolean {
    return shouldMountBlock(this.view?.mode ?? null, this.shownMode);
  }

  private modeKey(requireFresh = true): ModeKey | undefined {
    if (!this.view?.direct) return undefined;
    const { tab, file } = this.view;
    const section = this.source.section();
    if (!section || (requireFresh && !isFreshSection(section, tab.getViewData(), this.source.body)))
      return undefined;
    return { tab, file, line: section.lineStart, source: this.source.body };
  }

  private start(recheck = false): void {
    if (this.session) return;
    const key = recheck ? undefined : this.modeKey();
    if (!recheck && this.view?.direct && !key) return;
    const session = this.addChild(new Component());
    this.session = session;
    if (!recheck) {
      this.handoff =
        (key ? takeMode(key) : undefined) ??
        takeHandoff(this.ctx.sourcePath, this.source.body, this.ctx.docId);
      if (this.handoff) this.handoff.live.owner = this;
    }
    const section = this.source.section();
    const result = parseSpec(this.source.body, section ? section.lineStart + 2 : 1);
    if (!result.ok) {
      this.renderErrors(result.errors);
      return;
    }

    rememberView(this.ctx.docId, this.containerEl);
    const inline = result.spec.state ?? {};
    const data = new DataSync(
      this.app,
      this.ctx.sourcePath,
      result.stateFrom.map(linkPath),
      Object.keys(inline),
      () => this.restart(session),
      () => this.session === session,
    );
    this.data = data;
    data.load();
    if (data.errors.length) this.renderErrors(data.errors);
    else if (!recheck && !data.hasData && !this.handoff?.drain)
      this.mount(session, result.spec, inline, data);
    else void this.mountWithData(session, result.spec, data, recheck);
  }

  private async mountWithData(
    session: Component,
    spec: Spec,
    data: DataSync,
    recheck: boolean,
  ): Promise<void> {
    const offered = this.handoff;
    if (offered?.drain && !(await offered.drain)) offered.invalid = true;
    if (this.session !== session || !this.isShown()) return;
    const loaded = await data.loadState();
    if (!loaded || this.session !== session || !this.isShown()) return;
    if (recheck && data.source) {
      const locate = this.source.capture();
      const text = await this.app.vault.read(data.source);
      if (this.session !== session || !this.isShown()) return;
      const errors = data.sourceErrors(text);
      if (errors.length) return this.renderErrors(errors);
      if (!locate(text) || (this.view?.direct && this.view.tab.getViewData() !== text)) {
        const line = this.source.section()?.lineStart;
        const current = findJsonBlocks(text, 'json-render').find((block) => block.open === line);
        if (current) {
          const result = parseSpec(current.body, current.open + 2);
          if (!result.ok) return this.renderErrors(result.errors);
        }
        return this.renderErrors(['The source block changed']);
      }
    } else if (this.view?.direct && !this.modeKey()) return;
    if (!loaded.ok) this.renderErrors(loaded.errors);
    else this.mount(session, spec, { ...spec.state, ...loaded.values }, data);
  }

  private restart(session: Component): void {
    if (this.session !== session) return;
    this.writer?.invalidate();
    this.release(true);
    this.stop();
    if (this.isShown()) this.start(true);
  }

  private mount(session: Component, spec: Spec, state: StateSnapshot, data: DataSync): void {
    const errors = structureErrors({ ...spec, state });
    if (errors.length) return this.renderErrors(errors);
    const owners = data.ownership;
    if (this.handoff && (this.handoff.invalid || !sameOwners(this.handoff.owners, owners)))
      this.release(true);
    const carried = this.handoff;
    const live = carried?.live ?? createLiveBlock(this.containerEl.doc, { ...spec, state });
    live.owner = this;
    const handoff: ModeHandoff = carried ?? { live, owners, source: this.source.body };
    this.handoff = handoff;
    this.containerEl.appendChild(live.host);
    if (!live.portalHost.isConnected) this.containerEl.doc.body.appendChild(live.portalHost);
    const inline = new InlineState(this.app, this.source, spec.state ?? {}, data, (written) => {
      handoff.source = written;
      const owner = live.owner;
      const key = owner instanceof JsonRenderBlock && owner !== this && owner.modeKey();
      if (key) offerMode(key, handoff);
      else offerHandoff(this.ctx.sourcePath, this.ctx.docId, this.containerEl, handoff);
    });
    data.attach(live.store, () => inline.validate(), carried ? state : undefined);
    this.writer = session.addChild(
      new StateWriter(this.containerEl, live.store, inline, data, () => {
        handoff.invalid = true;
        this.restart(session);
      }),
    );
  }

  private stop(): void {
    const session = this.session;
    if (!session) return;
    const mode = this.shownMode;
    const key = mode !== null && mode !== this.view?.mode ? this.modeKey(false) : undefined;
    this.session = null;
    this.removeChild(session);
    if (this.handoff && this.handoff.live.owner === this) {
      this.handoff.drain = this.writer?.drained ?? this.handoff.drain;
      if (key) offerMode(key, this.handoff);
    }
    const data = this.data;
    this.data = undefined;
    if (data) {
      if (this.writer?.drained) void this.writer.drained.then(() => data.unload());
      else data.unload();
    }
    this.writer = undefined;
    this.release(!!this.view && mode === null);
    this.containerEl.empty();
  }

  private release(terminal: boolean): void {
    const live = this.handoff?.live;
    this.handoff = undefined;
    if (!live || live.owner !== this) return;
    live.owner = null;
    if (terminal || !isOffered(live)) live.destroy();
  }

  private renderErrors(errors: string[]): void {
    this.release(true);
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
