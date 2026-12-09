import type { Spec } from '@json-render/core';
import { Component, setIcon, type App, type MarkdownSectionInformation } from 'obsidian';
import { parseSpec, structureErrors } from '../spec';
import { DataSync, type DataChange } from '../state/data-sync';
import { InlineState } from '../state/inline';
import { linkPath, propertyStateFrom } from '../state/state-from';
import { StateWriter, type StateSnapshot, type StateTarget } from '../state/writer';
import { cancelHandoff, offerHandoff, type BlockLocation } from './handoff';
import { createLiveBlock, type LiveBlock } from './live-block';

export class BlockSession extends Component {
  private live: LiveBlock | null = null;
  private stateSync: Component | null = null;
  private inline: InlineState | null = null;
  private data: DataSync | null = null;
  private writer: StateWriter | null = null;
  private error: HTMLElement | null = null;
  private attachmentRevision = 0;

  constructor(
    private readonly app: App,
    public location: BlockLocation,
    private releaseOwner: (() => void) | null,
  ) {
    super();
  }

  get persistedSource(): string {
    return this.inline?.persistedSource ?? this.location.renderedSource;
  }

  get section(): MarkdownSectionInformation | null {
    return this.inline?.section ?? null;
  }

  onload(): void {
    this.start();
  }

  onunload(): void {
    this.stateSync = null;
    cancelHandoff(this);
    this.clear();
  }

  move(location: BlockLocation, releaseOwner: () => void): void {
    this.location = location;
    this.releaseOwner = releaseOwner;
    this.attachmentRevision += 1;
    this.inline?.move(location);
    if (this.live) {
      this.live.attach(location.container);
      if (location.renderedSource !== this.persistedSource) offerHandoff(this);
      this.resumeWriting();
    } else if (!this.stateSync && !this.error) {
      this.start();
    }
  }

  park(): void {
    this.releaseOwner = null;
    this.attachmentRevision += 1;
    const revision = this.attachmentRevision;
    this.data?.pause();
    this.writer?.pause();
    queueMicrotask(() => {
      if (this.attachmentRevision === revision) this.live?.detach();
    });
  }

  detachOwner(): void {
    this.releaseOwner?.();
    this.releaseOwner = null;
  }

  end(): void {
    cancelHandoff(this);
    this.releaseOwner = null;
    this.data?.pause();
    this.writer?.pause();
    this.live?.destroy();
    this.live = null;
    this.error?.detach();
    void this.expireHandoff();
  }

  async expireHandoff(): Promise<void> {
    if (this.releaseOwner) {
      cancelHandoff(this);
      return;
    }
    const revision = this.attachmentRevision;
    const writer = this.writer;
    const stillParked = () => this.attachmentRevision === revision && !this.releaseOwner;
    try {
      if (writer?.inFlight) await writer.inFlight;
      if (stillParked() && writer?.hasPending) await this.data?.resume();
    } catch {
      writer?.discardPending();
    }
    if (stillParked()) this.unload();
  }

  private resumeWriting(): void {
    const writer = this.writer;
    if (!writer) return;
    const revision = this.attachmentRevision;
    const afterTransfer = (action: () => void) => {
      if (this.attachmentRevision === revision && this.releaseOwner && this.writer === writer)
        action();
    };
    const write = writer.inFlight;
    if (this.data && write) {
      writer.pause();
      const resume = () => afterTransfer(() => this.resumeWriting());
      void write.then(resume, resume);
      return;
    }
    const refresh = this.data?.resume();
    if (refresh) {
      writer.pause();
      void refresh.then(() => afterTransfer(() => writer.resume()));
    } else writer.resume();
  }

  private start(): void {
    const result = parseSpec(this.location.renderedSource);
    if (!result.ok) {
      this.renderErrors(result.errors);
      return;
    }

    const session = this.addChild(new Component());
    this.stateSync = session;
    const sourcePath = this.location.ctx.sourcePath;
    let property = propertyStateFrom(this.app, sourcePath);
    const blockNames = result.stateFrom.map(linkPath);
    const inline = result.spec.state ?? {};
    const data = property.ok
      ? session.addChild(
          new DataSync(
            this.app,
            sourcePath,
            [...property.names, ...blockNames],
            () => this.inline?.persistedKeys ?? Object.keys(inline),
            (change) => this.handleDataChange(session, change),
          ),
        )
      : null;
    session.registerEvent(
      this.app.metadataCache.on('changed', (file) => {
        if (file.path !== sourcePath) return;
        const current = propertyStateFrom(this.app, sourcePath);
        if (JSON.stringify(current) === JSON.stringify(property)) return;
        property = current;
        if (!current.ok) this.handleDataChange(session, { kind: 'invalid' });
        else if (data) data.setNames([...current.names, ...blockNames]);
        else this.handleDataChange(session, { kind: 'reload' });
      }),
    );
    if (!property.ok || !data) {
      if (!property.ok) this.renderErrors(property.errors);
      return;
    }

    if (property.names.length + blockNames.length === 0)
      this.show(session, result.spec, inline, data);
    else void this.mountWithData(session, result.spec, inline, data);
  }

  private async mountWithData(
    session: Component,
    spec: Spec,
    inline: StateSnapshot,
    data: DataSync,
  ): Promise<void> {
    const loaded = await data.loadState();
    if (this.stateSync !== session || !loaded) return;
    if (!loaded.ok) this.renderErrors(loaded.errors);
    else this.show(session, spec, { ...inline, ...loaded.values }, data);
  }

  private show(session: Component, spec: Spec, state: StateSnapshot, data: DataSync): void {
    const errors = structureErrors({ ...spec, state });
    if (errors.length > 0) this.renderErrors(errors);
    else this.mount(session, spec, state, data);
  }

  private handleDataChange(session: Component, change: DataChange): void {
    if (this.stateSync !== session) return;
    if (change.kind === 'validate' && this.writer) {
      this.writer.pause();
      if (this.releaseOwner) this.resumeWriting();
      return;
    }
    this.stateSync = null;
    if (change.kind === 'owners') this.inline?.excludeExternalKeys(change.externalKeys);
    if (change.kind === 'invalid') this.writer?.discardPending();
    this.removeChild(session);
    this.clear();
    if (this.releaseOwner) {
      cancelHandoff(this);
      this.start();
    }
  }

  private mount(session: Component, spec: Spec, state: StateSnapshot, data: DataSync): void {
    const { container } = this.location;
    const live = createLiveBlock(container.doc, { ...spec, state });
    this.live = live;
    live.attach(container);
    this.data = data;
    data.attach(live.store);
    const inline = new InlineState(this.app, this.location, spec.state ?? {}, data.keys, () => {
      if (this.live && this.inline === inline) offerHandoff(this);
    });
    this.inline = inline;
    const targets: StateTarget[] = [inline, data];
    this.writer = session.addChild(new StateWriter(live.host, live.store, targets));
  }

  private clear(): void {
    this.inline = null;
    this.data = null;
    this.writer = null;
    this.live?.destroy();
    this.live = null;
    this.error?.detach();
    this.error = null;
  }

  private renderErrors(errors: string[]): void {
    const callout = this.location.container.createDiv({
      cls: 'callout json-render-error',
      attr: { 'data-callout': 'error' },
    });
    this.error = callout;
    const title = callout.createDiv({ cls: 'callout-title' });
    setIcon(title.createDiv({ cls: 'callout-icon' }), 'zap');
    title.createDiv({ cls: 'callout-title-inner', text: 'Invalid json-render block' });
    const content = callout.createDiv({ cls: 'callout-content' });
    for (const error of errors) content.createDiv({ cls: 'json-render-error-detail', text: error });
  }
}
