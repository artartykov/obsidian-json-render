import type { StateStore } from '@json-render/core';
import { Component, type App, type TAbstractFile, type TFile } from 'obsidian';
import { collectState, readDataNote, writeDataNote, type DataSource } from './data-note';
import type { StateSnapshot, StateTarget } from './writer';

export type DataLoad = { ok: true; values: StateSnapshot } | { ok: false; errors: string[] };

type DataRead =
  | { ok: true; values: StateSnapshot; owners: Record<string, string> }
  | { ok: false; errors: string[] };

export class DataSync extends Component implements StateTarget {
  private files: TFile[] = [];
  private resolved: (string | null)[] = [];
  private owners: Record<string, string> = {};
  private readonly synced = new Map<string, string>();
  private store: StateStore | null = null;

  constructor(
    private readonly app: App,
    private readonly sourcePath: string,
    private readonly names: string[],
    private readonly inlineKeys: string[],
    private readonly restart: () => void,
    private readonly isCurrent: () => boolean,
  ) {
    super();
  }

  get ownership(): Readonly<Record<string, string>> {
    return this.owners;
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
    if (!result || !result.ok) return result;
    this.owners = result.owners;
    for (const [key, value] of Object.entries(result.values))
      this.synced.set(key, JSON.stringify(value));
    return { ok: true, values: result.values };
  }

  attach(store: StateStore, fresh?: StateSnapshot): void {
    this.store = store;
    if (fresh)
      store.update(
        Object.fromEntries(Object.keys(this.owners).map((key) => [pointer(key), fresh[key]])),
      );
  }

  isDirty(snapshot: StateSnapshot): boolean {
    return Object.keys(this.owners).some(
      (key) => JSON.stringify(snapshot[key]) !== this.synced.get(key),
    );
  }

  async write(snapshot: StateSnapshot): Promise<void> {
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

  private async read(): Promise<DataRead | null> {
    const sources: DataSource[] = [];
    const errors: string[] = [];
    for (const file of this.files) {
      const text = await this.app.vault.cachedRead(file);
      if (!this.isCurrent()) return null;
      const note = readDataNote(text);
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
    if (!store) {
      this.restart();
      return;
    }
    const result = await this.read();
    if (!result || !this.isCurrent()) return;
    if (!result.ok || !sameOwners(result.owners, this.owners)) {
      this.restart();
      return;
    }
    const updates: StateSnapshot = {};
    for (const [key, value] of Object.entries(result.values)) {
      const json = JSON.stringify(value);
      if (json === this.synced.get(key)) continue;
      this.synced.set(key, json);
      if (json !== JSON.stringify(store.get(pointer(key)))) updates[pointer(key)] = value;
    }
    if (Object.keys(updates).length > 0) store.update(updates);
  }
}

export function sameOwners(
  a: Readonly<Record<string, string>>,
  b: Readonly<Record<string, string>>,
): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}

function pointer(key: string): string {
  return `/${key.replaceAll('~', '~0').replaceAll('/', '~1')}`;
}
