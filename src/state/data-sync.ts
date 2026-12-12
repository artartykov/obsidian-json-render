import type { StateStore } from '@json-render/core';
import { Component, type App, type TAbstractFile, type TFile } from 'obsidian';
import {
  assertUnambiguous,
  captureEdits,
  recoveryValues,
  baselineForKey,
  collectState,
  readDataNote,
  writeDataNote,
  sameOwners,
  type Owners,
  type DataSource,
  type DataEdit,
} from './data-note';
import type { InlineState } from './inline';
import { resolveSources, sourceStateFrom } from './state-from';
import type { StateSnapshot, WriteResult } from './writer';

export type DataLoad = { ok: true; values: StateSnapshot } | { ok: false; errors: string[] };

type TransformResult = 'retry' | 'rejected' | { text: string; confirm: (current: boolean) => void };

export class DataSync extends Component {
  readonly source: TFile | null;
  readonly errors: string[];
  validationError?: string;
  private readonly files: Map<string, TFile>;
  private owners: Owners = {};
  private readonly synced = new Map<string, DataEdit['baseline']>();
  private readonly live = new Map<string, DataEdit['proposal']>();
  private readonly deferred = new Set<string>();
  private store: StateStore | null = null;
  private validateSource?: () => Promise<boolean>;
  private invalid = false;
  private committing?: TFile;
  private pendingEdits?: ReadonlyMap<string, DataEdit>;
  private modifiedDuringCommit = false;
  private eventRevision = 0;
  private readonly refreshing = new Map<'source' | 'data', Promise<void>>();

  constructor(
    private readonly app: App,
    private readonly sourcePath: string,
    private readonly blockNames: string[],
    private readonly inlineKeys: string[],
    private readonly restart: () => void,
    private readonly isCurrent: () => boolean,
  ) {
    super();
    this.source = app.vault.getFileByPath(sourcePath);
    const { files, errors } = resolveSources(app, sourcePath, blockNames);
    this.files = files;
    this.errors = errors;
  }

  get hasData(): boolean {
    return this.files.size > 0;
  }

  get ownership(): Owners {
    return this.owners;
  }

  get keys(): ReadonlySet<string> {
    return new Set(Object.keys(this.owners));
  }

  onload(): void {
    const { vault, metadataCache } = this.app;
    const check = () => {
      if (!this.resolutionMatches()) this.invalidate();
    };
    this.registerEvent(
      metadataCache.on('changed', (file) => {
        if (file.path === this.sourcePath) check();
        this.onModify(file);
      }),
    );
    this.registerEvent(vault.on('modify', (file) => this.onModify(file)));
    this.registerEvent(vault.on('create', check));
    this.registerEvent(vault.on('delete', check));
    this.registerEvent(vault.on('rename', check));
  }

  async loadState(): Promise<DataLoad | null> {
    const result = await this.read();
    if (!this.isCurrent()) return null;
    if (!result.ok) return result;
    this.owners = result.owners;
    for (const key of Object.keys(result.values)) {
      this.synced.set(key, baselineForKey(result, key));
    }
    return result;
  }

  attach(store: StateStore, validateSource: () => Promise<boolean>, fresh?: StateSnapshot): void {
    this.validateSource = validateSource;
    this.store = store;
    this.register(
      store.subscribe(() => {
        if (this.live.size) this.remember(this.capture(store.getSnapshot()));
      }),
    );
    if (fresh)
      store.update(
        Object.fromEntries(Object.keys(this.owners).map((key) => [pointer(key), fresh[key]])),
      );
  }

  private sources(snapshot: StateSnapshot) {
    if (!this.live.size) return this.synced;
    const sources = new Map(this.synced);
    for (const [key, proposal] of this.live)
      if (snapshot[key] !== this.synced.get(key)?.value) sources.set(key, proposal);
    return sources;
  }

  private remember(edits: ReadonlyMap<string, DataEdit>) {
    this.live.clear();
    for (const [key, { proposal, baseline }] of edits)
      if (proposal.literals.length || proposal.unresolved.length || baseline.literals.length)
        this.live.set(key, proposal);
  }

  recovery(snapshot: StateSnapshot): string {
    return recoveryValues(snapshot, this.synced, this.sources(snapshot));
  }

  isDirty(snapshot: StateSnapshot): boolean {
    return this.capture(snapshot).size > 0;
  }

  refreshRevertedKeys(snapshot: StateSnapshot): void {
    if (!this.deferred.size) return;
    const edits = this.capture(snapshot);
    for (const key of this.deferred) {
      if (edits.has(key)) continue;
      this.startRefresh(false);
      return;
    }
  }

  capture(snapshot: StateSnapshot) {
    return captureEdits(snapshot, this.synced, this.sources(snapshot));
  }

  cancel(): void {
    this.invalid = true;
  }

  private invalidate(): void {
    if (!this.invalid) {
      this.invalid = true;
      this.restart();
    }
  }

  private resolutionMatches(
    resolution = resolveSources(this.app, this.sourcePath, this.blockNames),
  ): boolean {
    if (this.app.vault.getFileByPath(this.sourcePath) !== this.source) return false;
    const { files, errors } = resolution;
    if (this.errors.length || errors.length || files.size !== this.files.size) return false;
    for (const [path, file] of files) if (this.files.get(path) !== file) return false;
    return true;
  }

  sourceErrors(text: string): string[] {
    const actual = resolveSources(
      this.app,
      this.sourcePath,
      this.blockNames,
      sourceStateFrom(text),
    );
    if (actual.errors.length) return actual.errors;
    return this.resolutionMatches(actual) && this.resolutionMatches()
      ? []
      : ['Data note links changed'];
  }

  async write(
    edits: Map<string, DataEdit>,
    inline: ReturnType<InlineState['prepare']>,
  ): Promise<boolean> {
    this.pendingEdits = edits;
    try {
      for (const [key, edit] of edits) assertUnambiguous(key, edit);
      return await this.save(edits, inline);
    } finally {
      this.pendingEdits = undefined;
      for (const key of edits.keys()) this.deferred.add(key);
    }
  }

  private async save(
    edits: Map<string, DataEdit>,
    inline: ReturnType<InlineState['prepare']>,
  ): Promise<boolean> {
    let validityMs = 500;
    while (!this.invalid) {
      while (this.refreshing.size) await Promise.all(this.refreshing.values());
      if (this.invalid || !this.source || !this.resolutionMatches()) return false;
      const revision = this.eventRevision;
      const fileStats = [this.source, ...this.files.values()].map((file) => ({
        file,
        mtime: file.stat.mtime,
        size: file.stat.size,
      }));
      if (this.hasData) {
        if (!(await inline.validate())) return false;
        const current = await this.readOwnedValues();
        if (!current?.ok) {
          this.validationError = current?.errors[0];
          return false;
        }
      }
      const deadline = Date.now() + validityMs;
      const check = (destination: TFile): WriteResult => {
        if (this.invalid || !this.resolutionMatches()) return 'rejected';
        if (this.eventRevision !== revision || Date.now() >= deadline) return 'retry';
        for (const { file, mtime, size } of fileStats) {
          if (file !== destination && (file.stat.mtime !== mtime || file.stat.size !== size))
            return 'retry';
        }
        return 'accepted';
      };
      const external = await this.writeExternal(edits, check);
      const result = external === 'accepted' ? await inline.save(check) : external;
      if (result !== 'retry') return result === 'accepted' && !this.invalid;
      if (Date.now() >= deadline) validityMs *= 2;
    }
    return false;
  }

  async process(file: TFile, transform: (text: string) => TransformResult): Promise<WriteResult> {
    let result: TransformResult | undefined;
    try {
      await this.app.vault.process(file, (text) => {
        result = transform(text);
        this.committing = file;
        return typeof result === 'string' ? text : result.text;
      });
      if (!result || typeof result === 'string') return result ?? 'rejected';
      result.confirm(!this.invalid);
      return 'accepted';
    } catch (error) {
      if (result === 'rejected') return 'rejected';
      throw new Error(`${file.path}: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.committing = undefined;
      if (this.modifiedDuringCommit) {
        this.modifiedDuringCommit = false;
        this.onModify(file);
      }
    }
  }

  private async writeExternal(
    edits: Map<string, DataEdit>,
    check: (file: TFile) => WriteResult,
  ): Promise<WriteResult> {
    for (const [path, file] of this.files) {
      if (!edits.size) break;
      const changes = new Map([...edits].filter(([key]) => this.owners[key] === path));
      if (!changes.size) continue;
      const keys = Object.keys(this.owners).filter((key) => this.owners[key] === path);
      const before = check(file);
      if (before !== 'accepted') return before;
      const outcome = await this.process(file, (text) => {
        const updated = writeDataNote(text, changes, keys);
        if (!updated.accepted) {
          const note = readDataNote(text);
          if (!note.ok) this.validationError = path + ': ' + note.errors.join(' ');
          return 'rejected';
        }
        const validity = check(file);
        if (validity !== 'accepted') return validity;
        return {
          text: updated.text,
          confirm: () => {
            for (const key of updated.confirmed.keys()) edits.delete(key);
            const snapshot = this.store?.getSnapshot();
            const pending = snapshot ? this.capture(snapshot) : new Map<string, DataEdit>();
            for (const [key, baseline] of updated.confirmed) {
              const proposal = pending.get(key)?.proposal ?? this.synced.get(key);
              this.synced.set(key, baseline);
              if (proposal && (proposal.unresolved.length || proposal.fileKey !== baseline.fileKey))
                pending.set(key, { baseline, proposal });
              else pending.delete(key);
              this.deferred.delete(key);
            }
            this.remember(pending);
          },
        };
      });
      if (outcome !== 'accepted') return outcome;
    }
    return 'accepted';
  }

  private async read() {
    const sources: DataSource[] = [];
    const errors: string[] = [];
    const notes = await Promise.all(
      Array.from(this.files, async ([path, file]) => ({
        path,
        note: readDataNote(await this.app.vault.read(file)),
      })),
    );
    for (const { path, note } of notes) {
      if (note.ok) sources.push({ path, blocks: note.blocks });
      else errors.push(...note.errors.map((error) => `${path}: ${error}`));
    }
    if (errors.length > 0) return { ok: false as const, errors };
    return collectState(sources, this.inlineKeys);
  }

  private async readOwnedValues() {
    const result = await this.read();
    if (result.ok && !sameOwners(result.owners, this.owners)) return null;
    return result;
  }

  private onModify(file: TAbstractFile): void {
    const sourceChanged = file.path === this.sourcePath;
    if (this.invalid || (!sourceChanged && !this.files.has(file.path))) return;
    if (this.committing?.path === file.path) {
      this.modifiedDuringCommit = true;
      return;
    }
    this.startRefresh(sourceChanged);
  }

  private startRefresh(sourceChanged: boolean): void {
    this.eventRevision++;
    const scope = sourceChanged ? 'source' : 'data';
    const current = (): boolean => this.refreshing.get(scope) === pending && !this.invalid;
    const pending = this.refresh(sourceChanged, current)
      .catch((error: unknown) => {
        if (!current()) return;
        console.error(error);
        this.invalidate();
      })
      .finally(() => {
        if (this.refreshing.get(scope) === pending) this.refreshing.delete(scope);
      });
    this.refreshing.set(scope, pending);
  }

  private async refresh(sourceChanged: boolean, current: () => boolean): Promise<void> {
    if (sourceChanged) {
      if (!(await this.validateSource?.()) && current()) this.invalidate();
      return;
    }
    const store = this.store;
    const pendingChanges = new Set(this.pendingEdits?.keys());
    if (!store) return this.invalidate();
    const result = await this.readOwnedValues();
    if (!current()) return;
    if (!result?.ok) {
      this.validationError = result?.errors[0];
      this.invalidate();
      return;
    }
    if (!this.isCurrent() || this.invalid) return;
    const updates: StateSnapshot = {};
    const edits = this.capture(store.getSnapshot());
    for (const [key, value] of Object.entries(result.values)) {
      if (pendingChanges.has(key) || this.pendingEdits?.has(key)) continue;
      const next = baselineForKey(result, key);
      const baseline = this.synced.get(key);
      this.deferred.delete(key);
      const local = store.get(pointer(key));
      if (edits.has(key)) {
        if (next.fileKey !== baseline?.fileKey) this.deferred.add(key);
        continue;
      }
      if (next.fileKey === baseline?.fileKey) continue;
      this.remember(edits);
      if (next.storeKey === baseline?.storeKey && !edits.size) {
        this.synced.set(key, { ...next, value: local });
        continue;
      }
      this.synced.set(key, next);
      updates[pointer(key)] = value;
    }
    if (Object.keys(updates).length > 0) store.update(updates);
  }
}

function pointer(key: string): string {
  return `/${key.replaceAll('~', '~0').replaceAll('/', '~1')}`;
}
