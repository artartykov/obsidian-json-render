import type { StateStore } from '@json-render/core';
import { Component, type App, type TAbstractFile, type TFile } from 'obsidian';
import {
  collectState,
  readDataNote,
  writeDataNote,
  sameOwners,
  type Owners,
  type CollectedState,
  type DataSource,
} from './data-note';
import type { StateSnapshot } from './writer';

export type DataLoad = { ok: true; values: StateSnapshot } | { ok: false; errors: string[] };

export class DataSync extends Component {
  private invalid = false;
  private stale = false;
  private deadline = Infinity;
  private get expired(): boolean {
    return Date.now() >= this.deadline;
  }

  private readonly revisions = new Map<TFile, { mtime: number; size: number }>();
  private readonly source: TFile | null;
  private files: TFile[] = [];
  private resolved: (string | null)[] = [];
  private owners: Owners = {};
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
    this.source = app.vault.getFileByPath(sourcePath);
  }

  private get needsRecheck(): boolean {
    return this.stale && !this.invalid;
  }

  get ownership(): Owners {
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

  cancel(): void {
    this.invalid = true;
  }

  invalidate(): false {
    if (!this.invalid) {
      this.invalid = true;
      this.restart();
    }
    return false;
  }

  validateOrRestart(destination?: TFile): boolean {
    if (this.invalid) return false;
    if (!this.resolutionMatches()) return this.invalidate();
    if (this.stale || this.expired) {
      this.stale = true;
      return false;
    }
    for (const [file, { mtime, size }] of this.revisions) {
      if (file !== destination && (file.stat.mtime !== mtime || file.stat.size !== size)) {
        this.stale = true;
        return false;
      }
    }
    return true;
  }

  async write(
    snapshot: StateSnapshot,
    validateSource: () => Promise<boolean>,
    saveInline?: () => Promise<void>,
  ): Promise<boolean> {
    const { vault } = this.app;
    const listener = vault.on('modify', (file) => {
      if (this.resolved.includes(file.path) || file.path === this.sourcePath) this.stale = true;
    });
    try {
      let validityMs = 500;
      do {
        if (await this.writeExternal(snapshot, validateSource, validityMs)) {
          if (saveInline && this.validateOrRestart()) await saveInline();
        }
        if (this.expired) validityMs *= 2;
      } while (this.needsRecheck);
      return !this.invalid;
    } finally {
      vault.offref(listener);
    }
  }

  private async writeExternal(
    snapshot: StateSnapshot,
    validateSource: () => Promise<boolean>,
    validityMs: number,
  ): Promise<boolean> {
    this.stale = false;
    this.deadline = Infinity;
    this.revisions.clear();
    if (!this.validateOrRestart()) return false;
    const source = this.source;
    if (!source) return this.invalidate();
    for (const file of [source, ...this.files]) this.revisions.set(file, { ...file.stat });
    if (!(await validateSource())) return this.invalidate();
    const result = await this.read(true);
    if (!result?.ok || !sameOwners(result.owners, this.owners)) return this.invalidate();
    this.deadline = Date.now() + validityMs;
    for (const file of this.files) {
      const owned = Object.entries(this.owners).filter(([, owner]) => owner.path === file.path);
      const changes = Object.fromEntries(
        owned
          .filter(([key]) => this.changed(key, snapshot[key]))
          .map(([key]) => [key, snapshot[key]]),
      );
      if (Object.keys(changes).length === 0) continue;
      if (!this.validateOrRestart(file)) return false;
      let accepted = false;
      await this.app.vault.process(file, (text) => {
        const updated = writeDataNote(text, changes, {
          path: file.path,
          owners: Object.fromEntries(owned),
        });
        if (!updated.accepted) {
          this.invalidate();
          return text;
        }
        if (!this.validateOrRestart(file)) return text;
        accepted = true;
        for (const [key, value] of Object.entries(changes))
          this.synced.set(key, JSON.stringify(value));
        return updated.text;
      });
      if (this.needsRecheck) return false;
      if (!accepted) return this.invalidate();
    }
    return true;
  }

  private changed(key: string, value: unknown): boolean {
    return JSON.stringify(value) !== this.synced.get(key);
  }

  private async read(forWrite = false): Promise<CollectedState | null> {
    const sources: DataSource[] = [];
    const errors: string[] = [];
    for (const file of this.files) {
      const text = forWrite
        ? await this.app.vault.read(file)
        : await this.app.vault.cachedRead(file);
      if (!forWrite && !this.isCurrent()) return null;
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

  private resolutionMatches(): boolean {
    if (this.app.vault.getFileByPath(this.sourcePath) !== this.source) return false;
    return this.names.every((name, index) => {
      const file = this.resolve(name);
      return (
        (file?.path ?? null) === this.resolved[index] &&
        (!file || !this.files.length || this.files.includes(file))
      );
    });
  }

  private onResolutionChange(): void {
    if (!this.resolutionMatches()) this.invalidate();
  }

  private async refresh(): Promise<void> {
    const store = this.store;
    if (!store) {
      this.invalidate();
      return;
    }
    const result = await this.read();
    if (!result || !this.isCurrent()) return;
    if (!result.ok || !sameOwners(result.owners, this.owners)) {
      this.invalidate();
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

function pointer(key: string): string {
  return `/${key.replaceAll('~', '~0').replaceAll('/', '~1')}`;
}
