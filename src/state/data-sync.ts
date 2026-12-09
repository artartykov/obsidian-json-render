import type { StateStore } from '@json-render/core';
import { Component, type App, type TAbstractFile, type TFile } from 'obsidian';
import { collectState, readDataNote, writeDataNote, type DataSource } from './data-note';
import type { StateSnapshot, StateTarget } from './writer';

export type DataLoad = { ok: true; values: StateSnapshot } | { ok: false; errors: string[] };

export type DataChange =
  | { kind: 'reload' }
  | { kind: 'validate' }
  | { kind: 'invalid' }
  | { kind: 'owners'; externalKeys: ReadonlySet<string> };

type DataRead =
  | { ok: true; values: StateSnapshot; owners: Record<string, string> }
  | { ok: false; errors: string[] };

export class DataSync extends Component implements StateTarget {
  private files: TFile[] = [];
  private resolved: (string | null)[] = [];
  private owners: Record<string, string> = {};
  private readonly synced = new Map<string, string>();
  private store: StateStore | null = null;
  private paused = false;
  private needsRefresh = false;
  private refreshTask: Promise<void> | null = null;
  private writing = false;
  private revision = 0;

  constructor(
    private readonly app: App,
    private readonly sourcePath: string,
    private names: string[],
    private readonly inlineKeys: () => string[],
    private readonly onChange: (change: DataChange) => void,
  ) {
    super();
  }

  get keys(): ReadonlySet<string> {
    return new Set(Object.keys(this.owners));
  }

  onload(): void {
    const { vault } = this.app;
    this.registerEvent(vault.on('modify', (file) => this.onModify(file)));
    this.registerEvent(vault.on('create', () => this.onResolutionChange()));
    this.registerEvent(vault.on('delete', () => this.onResolutionChange()));
    this.registerEvent(vault.on('rename', () => this.onResolutionChange()));
  }

  async loadState(): Promise<DataLoad | null> {
    const result = await this.read();
    if (!result) return null;
    if (!result.ok) return result;
    this.owners = result.owners;
    for (const [key, value] of Object.entries(result.values))
      this.synced.set(key, JSON.stringify(value));
    return { ok: true, values: result.values };
  }

  setNames(names: string[]): void {
    this.names = names;
    this.revalidate();
  }

  attach(store: StateStore): void {
    this.store = store;
  }

  pause(): void {
    this.paused = true;
  }

  resume(): Promise<void> | null {
    this.paused = false;
    return this.startRefresh();
  }

  onunload(): void {
    this.store = null;
    this.paused = true;
    this.needsRefresh = false;
  }

  isDirty(snapshot: StateSnapshot): boolean {
    return Object.keys(this.owners).some(
      (key) => JSON.stringify(snapshot[key]) !== this.synced.get(key),
    );
  }

  async write(snapshot: StateSnapshot, canWrite: () => boolean): Promise<void> {
    this.writing = true;
    this.revision += 1;
    try {
      await this.writeChanges(snapshot, canWrite);
    } finally {
      this.writing = false;
      void this.startRefresh();
    }
  }

  private async writeChanges(snapshot: StateSnapshot, canWrite: () => boolean): Promise<void> {
    for (const file of this.files) {
      if (!canWrite()) return;
      const changes = Object.fromEntries(
        Object.entries(this.owners)
          .filter(([key, path]) => path === file.path && this.changed(key, snapshot[key]))
          .map(([key]) => [key, snapshot[key]]),
      );
      if (Object.keys(changes).length === 0) continue;
      await this.app.vault.process(file, (text) => {
        if (!canWrite()) return text;
        for (const [key, value] of Object.entries(changes))
          this.synced.set(key, JSON.stringify(value));
        return writeDataNote(text, changes);
      });
    }
  }

  private changed(key: string, value: unknown): boolean {
    return JSON.stringify(value) !== this.synced.get(key);
  }

  private async read(): Promise<DataRead | null> {
    const files = this.names.map((name) => this.resolve(name));
    this.resolved = files.map((file) => file?.path ?? null);
    const errors = this.names.flatMap((name, index) => {
      const file = files[index];
      if (!file) return [`Data note not found: ${name}`];
      return file.path === this.sourcePath ? [`Data note is this note: ${name}`] : [];
    });
    if (errors.length > 0) return { ok: false, errors };
    this.files = files.filter(
      (file, index): file is TFile =>
        file !== null && files.findIndex((other) => other?.path === file.path) === index,
    );
    const sources: DataSource[] = [];
    for (const file of this.files) {
      if (this.paused) return null;
      try {
        const text = await this.app.vault.cachedRead(file);
        if (this.paused) return null;
        const note = readDataNote(text);
        if (note.ok) sources.push({ path: file.path, blocks: note.blocks });
        else errors.push(...note.errors.map((error) => `${file.path}: ${error}`));
      } catch {
        errors.push(`Could not read data note: ${file.path}`);
      }
    }
    if (errors.length > 0) return { ok: false, errors };
    return collectState(sources, this.inlineKeys());
  }

  private resolve(name: string): TFile | null {
    return this.app.metadataCache.getFirstLinkpathDest(name, this.sourcePath);
  }

  private onModify(file: TAbstractFile): void {
    if (!this.resolved.includes(file.path)) return;
    this.revalidate();
  }

  private onResolutionChange(): void {
    const current = this.names.map((name) => this.resolve(name)?.path ?? null);
    if (current.some((path, index) => path !== this.resolved[index])) this.revalidate();
  }

  private revalidate(): void {
    this.revision += 1;
    this.needsRefresh = true;
    this.onChange({ kind: 'validate' });
  }

  private get canRefresh(): boolean {
    return this.needsRefresh && !this.paused && !this.writing;
  }

  private startRefresh(): Promise<void> | null {
    if (this.canRefresh && !this.refreshTask) {
      this.refreshTask = this.refreshPending().finally(() => {
        this.refreshTask = null;
        return this.startRefresh();
      });
    }
    return this.refreshTask;
  }

  private async refreshPending(): Promise<void> {
    while (this.canRefresh) {
      this.needsRefresh = false;
      await this.refresh();
    }
  }

  private async refresh(): Promise<void> {
    const store = this.store;
    if (!store) {
      this.onChange({ kind: 'reload' });
      return;
    }
    const revision = this.revision;
    const result = await this.read();
    if (this.store !== store) return;
    if (this.paused || revision !== this.revision || !result) {
      this.needsRefresh = true;
      return;
    }
    if (!result.ok) {
      this.onChange({ kind: 'invalid' });
      return;
    }
    if (!sameOwners(result.owners, this.owners)) {
      this.owners = Object.fromEntries(
        Object.entries(this.owners).filter(([key, path]) => result.owners[key] === path),
      );
      this.onChange({ kind: 'owners', externalKeys: new Set(Object.keys(result.owners)) });
      return;
    }
    const updates: StateSnapshot = {};
    for (const [key, value] of Object.entries(result.values)) {
      const json = JSON.stringify(value);
      const synced = this.synced.get(key);
      if (json === synced) continue;
      this.synced.set(key, json);
      const path = pointer(key);
      if (JSON.stringify(store.get(path)) === synced) updates[path] = value;
    }
    if (Object.keys(updates).length > 0) store.update(updates);
  }
}

function sameOwners(a: Record<string, string>, b: Record<string, string>): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}

function pointer(key: string): string {
  return `/${key.replaceAll('~', '~0').replaceAll('/', '~1')}`;
}
