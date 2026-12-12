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
  closeOffers,
  isOffered,
  offerHandoff,
  cancelOffer,
  takeHandoff,
  pendingSaves,
  trackDrain,
  type ModeHandoff,
  type ModeKey,
  type HandoffKey,
  matchesHandoffKey,
} from './handoff';
import { InlineSource, InlineState } from '../state/inline';
import { createLiveBlock } from './live-block';
import { isFreshSection, isTopLevelFence, shouldMountBlock, shownMode } from './mode';
import { parseSpec, structureErrors } from '../spec';
import { linkPath } from '../state/state-from';
import { StateWriter, type StateSnapshot } from '../state/writer';

export class JsonRenderBlock extends MarkdownRenderChild {
  private static readonly copies = new Set<JsonRenderBlock>();
  private view?: {
    tab: MarkdownView;
    mode: MarkdownViewModeType;
    file: TFile;
    direct: boolean | undefined;
  };
  private handoff?: ModeHandoff;
  private writer?: StateWriter;
  private data?: DataSync;
  private readonly source: InlineSource;
  private awaitingSection?: TFile;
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
    closeOffers();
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
    closeOffers();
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
          (section ? isTopLevelFence(section) : undefined),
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

  private modeKey(): ModeKey | undefined {
    if (!this.view?.direct) return undefined;
    const { tab, file } = this.view;
    const section = this.source.section();
    if (!section || !isFreshSection(section, tab.getViewData(), this.source.body)) return undefined;
    return { tab, file, line: section.lineStart, text: section.text, source: this.source.body };
  }

  private standaloneKey(confirmed?: Pick<ModeKey, 'line' | 'text'>) {
    if (
      this.view ||
      !this.ctx.docId ||
      this.containerEl.closest('.internal-embed, .markdown-embed')
    )
      return;
    const file = this.app.vault.getFileByPath(this.ctx.sourcePath);
    if (!file) return;
    const source = this.source.body;
    if (!confirmed) {
      const section = this.source.section();
      if (!section || !isTopLevelFence(section) || !isFreshSection(section, section.text, source))
        return;
      confirmed = { line: section.lineStart, text: section.text };
    }
    return {
      tab: null,
      doc: this.containerEl.doc,
      docId: this.ctx.docId,
      file,
      ...confirmed,
      source,
    };
  }

  private currentKey(): HandoffKey | undefined {
    return this.modeKey() ?? this.standaloneKey();
  }

  private claim(key: HandoffKey): ModeHandoff | undefined {
    const offered = takeHandoff(key);
    if (!offered) return;
    const previous = offered.live.owner;
    if (previous instanceof JsonRenderBlock) {
      const current = previous.currentKey();
      if (!current || !matchesHandoffKey(key, current)) return;
      JsonRenderBlock.copies.delete(previous);
      previous.stop(true);
    }
    offered.live.owner = this;
    return offered;
  }

  private start(recheck = false): void {
    if (this.session) return;
    if (this.awaitingSection && !pendingSaves(this.awaitingSection)) {
      const section = this.source.section();
      if (!section || this.app.vault.getFileByPath(this.ctx.sourcePath) !== this.awaitingSection)
        return;
      if (this.view && this.view.direct === undefined) this.view.direct = isTopLevelFence(section);
      const text = this.view?.direct ? this.view.tab.getViewData() : section.text;
      const fence = findJsonBlocks(text, 'json-render').find(
        ({ open }) => open === section.lineStart,
      );
      if (!fence || !isFreshSection(section, text, fence.body)) return;
      this.source.body = fence.body;
      this.awaitingSection = undefined;
      recheck = true;
    }
    const key = recheck ? undefined : this.currentKey();
    if (!recheck && (!key || this.awaitingSection) && this.view?.direct !== false) {
      const file = this.app.vault.getFileByPath(this.ctx.sourcePath);
      const saves = file && pendingSaves(file);
      if (file && saves) {
        const session = this.addChild(new Component());
        this.session = session;
        this.awaitingSection = file;
        void saves.then(() => {
          if (this.session !== session || !this.isShown()) return;
          this.stop();
          this.start();
        });
        return;
      }
    }
    if (!recheck && this.view?.direct && !key) return;
    const session = this.addChild(new Component());
    this.session = session;
    if (key) {
      this.handoff = this.claim(key);
      const saves = this.handoff ? this.handoff.drain : pendingSaves(key.file);
      if (saves) {
        void this.resume(session, key, saves, this.handoff);
        return;
      }
    }
    this.loadBlock(session, recheck, key);
  }

  private revalidateOrRestart(key: HandoffKey): HandoffKey | undefined {
    const current = this.currentKey();
    if (current && matchesHandoffKey(key, current)) return current;
    this.stop();
    if (current || !this.view?.direct) this.start();
    return undefined;
  }

  private async readSource(file: TFile): Promise<string | null> {
    try {
      return await this.app.vault.read(file);
    } catch {
      return null;
    }
  }

  private async resume(
    session: Component,
    key: HandoffKey,
    saves: Promise<boolean>,
    offered?: ModeHandoff,
  ): Promise<void> {
    const saved = await saves;
    if (offered && !saved) offered.invalid = true;
    if (this.session !== session || !this.isShown()) return;
    if (offered) {
      offered.drain = undefined;
      this.source.body = offered.source;
    } else {
      const text = key.tab ? key.tab.getViewData() : await this.readSource(key.file);
      if (this.session !== session || !this.isShown()) return;
      if (text === null) return this.renderErrors(['The source block could not be read']);
      const fence = findJsonBlocks(text, 'json-render').find(({ open }) => open === key.line);
      if (!fence) return this.renderErrors(this.source.changeErrors(text));
      this.source.body = fence.body;
      if (!key.tab) {
        const section = this.source.section();
        if (!section || section.lineStart !== key.line || !matchesHandoffKey(key, { ...key, text }))
          return this.renderErrors(this.source.changeErrors(text));
        this.loadBlock(session, true, { ...key, text, source: fence.body });
        return;
      }
    }
    const current = this.revalidateOrRestart({ ...key, source: this.source.body });
    if (current && offered) cancelOffer(offered.live);
    if (current) this.loadBlock(session, false, current);
  }

  private loadBlock(session: Component, recheck: boolean, key?: HandoffKey): void {
    const section = this.source.section();
    const result = parseSpec(this.source.body, section ? section.lineStart + 2 : 1);
    if (!result.ok) {
      this.renderErrors(result.errors);
      return;
    }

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
    const verifyStandalone = key?.tab === null && !!this.handoff;
    if (data.errors.length) this.renderErrors(data.errors);
    else if (!recheck && !verifyStandalone && !data.hasData)
      this.mount(session, result.spec, inline, data);
    else void this.mountWithData(session, result.spec, data, recheck || verifyStandalone, key);
  }

  private async mountWithData(
    session: Component,
    spec: Spec,
    data: DataSync,
    recheck: boolean,
    key?: HandoffKey,
  ): Promise<void> {
    const loaded = await data.loadState();
    if (!loaded || this.session !== session || !this.isShown()) return;
    if (recheck && data.source) {
      const locate = this.source.capture();
      const text = await this.readSource(data.source);
      if (this.session !== session || !this.isShown()) return;
      if (text === null) return this.renderErrors(['The source block could not be read']);
      const errors = data.sourceErrors(text);
      if (errors.length) return this.renderErrors(errors);
      if (
        (key && key.text !== text) ||
        !locate(text) ||
        (this.view?.direct && this.view.tab.getViewData() !== text)
      )
        return this.renderErrors(this.source.changeErrors(text));
    }
    if (key && this.handoff) {
      if (!this.revalidateOrRestart(key)) return;
    } else if (!recheck && this.view?.direct && !this.modeKey()) return;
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
    const inline = new InlineState(
      this.app,
      this.source,
      spec.state ?? {},
      data,
      (written, position) => {
        handoff.source = written;
        if (this.view?.direct && this.view.file === data.source && this.shownMode !== null) {
          const { tab, file } = this.view;
          offerHandoff({ tab, file, ...position, source: written }, handoff);
        } else {
          const key = this.standaloneKey(position);
          if (key && key.file === data.source) offerHandoff(key, handoff);
        }
      },
    );
    data.attach(live.store, () => inline.validate(), carried ? state : undefined);
    this.writer = session.addChild(
      new StateWriter(this.containerEl, live.store, inline, data, () => {
        handoff.invalid = true;
        this.restart(session);
      }),
    );
  }

  private stop(transferring = false): void {
    const session = this.session;
    if (!session) return;
    const mode = this.shownMode;
    const key = mode !== null && mode !== this.view?.mode ? this.modeKey() : undefined;
    this.session = null;
    this.removeChild(session);
    if (this.handoff && this.handoff.live.owner === this) {
      this.handoff.drain = this.writer?.drained ?? this.handoff.drain;
      if (key && !transferring) offerHandoff(key, this.handoff);
      if (transferring || isOffered(this.handoff.live)) {
        this.handoff.live.host.detach();
        this.handoff.live.portalHost.detach();
      }
    }
    const data = this.data;
    this.data = undefined;
    if (data) {
      if (this.writer?.drained) {
        if (data.source) trackDrain(data.source, this.writer.drained);
        void this.writer.drained.then(() => data.unload());
      } else data.unload();
    }
    this.writer = undefined;
    if (transferring) this.handoff = undefined;
    else this.release(!!this.view && mode === null);
    this.containerEl.empty();
  }

  private release(terminal: boolean): void {
    const live = this.handoff?.live;
    this.handoff = undefined;
    if (!live || live.owner !== this) return;
    live.owner = null;
    if (terminal) cancelOffer(live);
    if (!isOffered(live)) live.destroy();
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
