import type { Spec } from '@json-render/core';
import {
  Component,
  MarkdownRenderChild,
  setIcon,
  type App,
  type MarkdownPostProcessorContext,
} from 'obsidian';
import { DataSync, canReuse } from '../state/data-sync';
import {
  isOffered,
  offerHandoff,
  placementOf,
  rememberView,
  takeHandoff,
  type CopyRef,
  type Placement,
} from './handoff';
import { InlineState } from '../state/inline';
import { copyModeOf, isLiveCopy, shownModeOf } from './mode';
import { createLiveBlock, type LiveBlock } from './live-block';
import { parseSpec, structureErrors } from '../spec';
import { linkPath, propertyStateFrom } from '../state/state-from';
import { StateWriter, type StateSnapshot, type StateTarget } from '../state/writer';

export class JsonRenderBlock extends MarkdownRenderChild {
  private live: LiveBlock | null = null;
  private session: Component | null = null;
  private active = false;
  private loaded = false;
  private placement: Placement | null = null;
  private section: number | null = null;

  constructor(
    private readonly app: App,
    private readonly source: string,
    containerEl: HTMLElement,
    private readonly ctx: MarkdownPostProcessorContext,
  ) {
    super(containerEl);
  }

  hasSource(source: string): boolean {
    return this.source === source;
  }

  onload(): void {
    this.loaded = true;
    this.registerEvent(this.app.workspace.on('layout-change', () => this.onLayoutChange()));
    this.refreshSoon();
  }

  onunload(): void {
    this.loaded = false;
    this.active = false;
    this.unloadSession();
    this.handOff();
  }

  private onLayoutChange(): void {
    if (this.active) this.retireIfHidden();
    this.refreshSoon();
  }

  private refreshSoon(): void {
    window.setTimeout(() => this.refresh(), 0);
  }

  private refresh(): void {
    if (!this.loaded) return;
    if (this.active) this.retireIfHidden();
    else if (this.shown()) this.start();
  }

  private retireIfHidden(): void {
    if (!this.shown()) this.hide();
  }

  private shown(): boolean {
    return isLiveCopy(copyModeOf(this.containerEl), shownModeOf(this.app, this.containerEl));
  }

  private start(): void {
    if (this.session !== null) return;
    this.active = true;
    this.containerEl.empty();
    const placement = placementOf(this.containerEl);
    this.placement = placement;
    this.section = this.ctx.getSectionInfo(this.containerEl)?.lineStart ?? null;
    const result = parseSpec(this.source);
    if (!result.ok) {
      this.renderErrors(result.errors);
      return;
    }

    rememberView(this.ctx.docId, placement);
    const session = this.addChild(new Component());
    this.session = session;
    const property = propertyStateFrom(this.app, this.ctx.sourcePath);
    session.registerEvent(
      this.app.metadataCache.on('changed', (file) => {
        if (file.path !== this.ctx.sourcePath) return;
        const current = propertyStateFrom(this.app, this.ctx.sourcePath);
        if (JSON.stringify(current) !== JSON.stringify(property)) this.restart(session);
      }),
    );
    if (!property.ok) {
      this.renderErrors(property.errors);
      return;
    }

    const live = takeHandoff(this.copyRef(this.source));
    if (live !== null) {
      live.owner = this;
      this.live = live;
    }

    const inline = result.spec.state ?? {};
    const names = [...property.names, ...result.stateFrom.map(linkPath)];
    if (names.length === 0) this.show(session, result.spec, inline, null);
    else void this.mountWithData(session, result.spec, inline, names);
  }

  private hide(): void {
    this.active = false;
    this.unloadSession();
    this.handOff();
    this.containerEl.empty();
  }

  private unloadSession(): void {
    const session = this.session;
    this.session = null;
    if (session !== null) this.removeChild(session);
  }

  private async mountWithData(
    session: Component,
    spec: Spec,
    inline: StateSnapshot,
    names: string[],
  ): Promise<void> {
    const data = session.addChild(
      new DataSync(this.app, this.ctx.sourcePath, names, Object.keys(inline), () =>
        this.restart(session),
      ),
    );
    const loaded = await data.loadState(this.live?.store);
    if (this.session !== session) return;
    if (!loaded.ok) {
      this.drop();
      this.renderErrors(loaded.errors);
    } else this.show(session, spec, { ...inline, ...loaded.values }, data);
  }

  private show(session: Component, spec: Spec, state: StateSnapshot, data: DataSync | null): void {
    const errors = structureErrors({ ...spec, state });
    if (errors.length > 0) {
      this.drop();
      this.renderErrors(errors);
    } else this.mount(session, spec, state, data);
  }

  private restart(session: Component): void {
    if (this.session !== session) return;
    this.unloadSession();
    this.drop();
    this.containerEl.empty();
    this.start();
  }

  private mount(session: Component, spec: Spec, state: StateSnapshot, data: DataSync | null): void {
    const keys = data?.keys ?? new Set<string>();
    if (this.live !== null && !canReuse(this.live.store, keys)) this.drop();
    const live = this.live ?? createLiveBlock(this.containerEl.doc, { ...spec, state });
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
        keys,
        (written) => {
          if (live.owner !== null && live.owner.hasSource(written)) return;
          offerHandoff(this.copyRef(written), live);
        },
      ),
      ...(data ? [data] : []),
    ];
    session.addChild(new StateWriter(this.containerEl, live.store, targets));
  }

  private handOff(): void {
    const live = this.detachLive();
    if (live !== null && !isOffered(live)) offerHandoff(this.copyRef(this.source), live);
  }

  private drop(): void {
    const live = this.detachLive();
    if (live !== null && !isOffered(live)) live.destroy();
  }

  private detachLive(): LiveBlock | null {
    const live = this.live;
    this.live = null;
    if (live === null || live.owner !== this) return null;
    live.owner = null;
    return live;
  }

  private copyRef(source: string): CopyRef {
    return {
      sourcePath: this.ctx.sourcePath,
      source,
      docId: this.ctx.docId,
      section: this.section,
      placement: this.placement ?? placementOf(this.containerEl),
    };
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
