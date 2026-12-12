import type { StateStore } from '@json-render/core';
import { Component } from 'obsidian';
import type { DataSync } from './data-sync';
import type { InlineState } from './inline';

const WRITE_DELAY_MS = 500;

export type StateSnapshot = Record<string, unknown>;

export class StateWriter extends Component {
  private timer: number | null = null;
  private dirty = false;
  private invalid = false;
  private pending?: Promise<void>;

  constructor(
    private readonly el: HTMLElement,
    private readonly store: StateStore,
    private readonly inline: InlineState,
    private readonly data: DataSync | null,
  ) {
    super();
  }

  onload(): void {
    this.register(
      this.store.subscribe(() => {
        this.dirty = true;
        this.schedule();
      }),
    );
    this.registerDomEvent(this.el, 'focusout', (event) => {
      if (this.dirty && isTextField(event.composedPath()[0] ?? null)) this.schedule();
    });
    const snapshot = this.store.getSnapshot();
    if (this.isDirty(snapshot)) {
      this.dirty = true;
      this.schedule();
    }
  }

  get drained(): Promise<void> | undefined {
    return this.pending;
  }

  invalidate(): void {
    this.invalid = true;
    this.data?.cancel();
    this.cancel();
  }

  onunload(): void {
    this.cancel();
    this.flush();
  }

  private schedule(): void {
    this.cancel();
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (!this.isTyping()) this.flush();
    }, WRITE_DELAY_MS);
  }

  private cancel(): void {
    if (this.timer === null) return;
    window.clearTimeout(this.timer);
    this.timer = null;
  }

  private isTyping(): boolean {
    const outer = this.el.doc.activeElement;
    if (!outer || !this.el.contains(outer)) return false;
    let active: Element = outer;
    while (active.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return isTextField(active);
  }

  private isDirty(snapshot: StateSnapshot): boolean {
    return this.inline.isDirty(snapshot) || !!this.data?.isDirty(snapshot);
  }

  private flush(): void {
    if (this.invalid || !this.dirty) return;
    this.dirty = false;
    const snapshot = this.store.getSnapshot();
    const canWrite = () => !this.invalid && (this.data?.validateOrRestart() ?? true);
    const inline = this.inline.prepare(snapshot, canWrite);
    const reject = () => {
      this.data?.invalidate();
      this.invalidate();
    };
    const write = async () => {
      if (this.invalid || !this.isDirty(snapshot)) return;
      let validityMs = WRITE_DELAY_MS;
      do {
        const accepted =
          !this.data || (await this.data.write(snapshot, inline.validate, validityMs));
        if (accepted && canWrite() && this.inline.isDirty(snapshot)) await inline.save(reject);
        if (this.data?.expired) validityMs *= 2;
      } while (this.data?.needsRecheck);
    };
    const pending = (this.pending?.then(write) ?? write()).catch(console.error).finally(() => {
      if (this.pending === pending) this.pending = undefined;
    });
    this.pending = pending;
  }
}

function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof Node)) return false;
  return (
    target.instanceOf(HTMLTextAreaElement) ||
    (target.instanceOf(HTMLInputElement) && target.type === 'text')
  );
}
