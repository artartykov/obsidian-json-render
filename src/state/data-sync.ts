import type { StateStore } from '@json-render/core';
import { Component, type App, type TAbstractFile, type TFile } from 'obsidian';
import { collectState, readDataNote, writeDataNote, type DataSource } from './data-note';
import type { StateSnapshot, StateTarget } from './writer';

export type DataLoad = { ok: true; values: StateSnapshot } | { ok: false; errors: string[] };

type DataRead =
  | { ok: true; values: StateSnapshot; owners: Record<string, string> }
  | { ok: false; errors: string[] };

const attachedKeys = new WeakMap<StateStore, ReadonlySet<string>>();
const pendingWrites = new WeakMap<StateStore, Promise<void>>();

export function canReuse(store: StateStore, keys: ReadonlySet<string>): boolean {
  const previous = attachedKeys.get(store);
  return previous === undefined || [...previous].every((key) => keys.has(key));
}

export class DataSync extends Component implements StateTarget {
  private files: TFile[] = [];
  private resolved: (string | null)[] = [];
  private owners: Record<string, string> = {};
  private readonly synced = new Map<string, string>();
  private values: StateSnapshot = {};
  private loading = false;
  private stale = false;
  private store: StateStore | null = null;

  constructor(
    private readonly app: App,
    private readonly sourcePath: string,
    private readonly names: string[],
    private readonly inlineKeys: string[],
    private readonly restart: () => void,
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

  async loadState(store?: StateStore): Promise<DataLoad> {
    this.loading = true;
    try {
      if (store !== undefined) await pendingWrites.get(store)?.catch(() => {});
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
      const result = await this.read();
      if (!result.ok) return result;
      this.owners = result.owners;
      this.values = result.values;
      for (const [key, value] of Object.entries(result.values))
        this.synced.set(key, JSON.stringify(value));
      return { ok: true, values: result.values };
    } finally {
      this.loading = false;
    }
  }

  attach(store: StateStore): void {
    this.store = store;
    attachedKeys.set(store, this.keys);
    this.apply(this.values);
    if (this.stale) {
      this.stale = false;
      void this.refresh();
    }
  }

  isDirty(snapshot: StateSnapshot): boolean {
    return Object.keys(this.owners).some(
      (key) => JSON.stringify(snapshot[key]) !== this.synced.get(key),
    );
  }

  write(snapshot: StateSnapshot): Promise<void> {
    const pending = this.writeChanges(snapshot);
    const store = this.store;
    if (store !== null) {
      pendingWrites.set(store, pending);
      void pending.then(
        () => this.releasePending(store, pending),
        () => this.releasePending(store, pending),
      );
    }
    return pending;
  }

  private releasePending(store: StateStore, pending: Promise<void>): void {
    if (pendingWrites.get(store) === pending) pendingWrites.delete(store);
  }

  private async writeChanges(snapshot: StateSnapshot): Promise<void> {
    for (const file of this.files) {
      const changes = Object.fromEntries(
        Object.entries(this.owners)
          .filter(([key, path]) => path === file.path && this.changed(key, snapshot[key]))
          .map(([key]) => [key, snapshot[key]]),
      );
      if (Object.keys(changes).length === 0) continue;
      await this.app.vault.process(file, (text) => {
        for (const [key, value] of Object.entries(changes))
          this.synced.set(key, JSON.stringify(value));
        return writeDataNote(text, changes);
      });
    }
  }

  private changed(key: string, value: unknown): boolean {
    return JSON.stringify(value) !== this.synced.get(key);
  }

  private async read(): Promise<DataRead> {
    const sources: DataSource[] = [];
    const errors: string[] = [];
    for (const file of this.files) {
      const note = readDataNote(await this.app.vault.cachedRead(file));
      if (note.ok) sources.push({ path: file.path, blocks: note.blocks });
      else errors.push(...note.errors.map((error) => `${file.path}: ${error}`));
    }
    if (errors.length > 0) return { ok: false, errors };
    return collectState(sources, this.inlineKeys);
  }

  private resolve(name: string): TFile | null {
    return this.app.metadataCache.getFirstLinkpathDest(name, this.sourcePath);
  }

  private onModify(file: TAbstractFile): void {
    if (this.resolved.includes(file.path)) void this.refresh();
  }

  private onResolutionChange(): void {
    const current = this.names.map((name) => this.resolve(name)?.path ?? null);
    if (current.some((path, index) => path !== this.resolved[index])) this.restart();
  }

  private async refresh(): Promise<void> {
    const store = this.store;
    if (store === null) {
      if (this.loading) this.stale = true;
      else this.restart();
      return;
    }
    const result = await this.read();
    if (!result.ok || !sameOwners(result.owners, this.owners)) {
      this.restart();
      return;
    }
    const changes: StateSnapshot = {};
    for (const [key, value] of Object.entries(result.values)) {
      const json = JSON.stringify(value);
      if (json === this.synced.get(key)) continue;
      this.synced.set(key, json);
      changes[key] = value;
    }
    this.apply(changes);
  }

  private apply(values: StateSnapshot): void {
    const store = this.store;
    if (store === null) return;
    const updates: StateSnapshot = {};
    for (const [key, value] of Object.entries(values)) {
      if (JSON.stringify(store.get(pointer(key))) !== JSON.stringify(value))
        updates[pointer(key)] = value;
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
