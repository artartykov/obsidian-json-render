import type { StateStore } from '@json-render/core';
import { Component } from 'obsidian';

const WRITE_DELAY_MS = 500;

export type StateSnapshot = Record<string, unknown>;

export interface StateTarget {
  isDirty(snapshot: StateSnapshot): boolean;
  write(snapshot: StateSnapshot, canWrite: () => boolean): Promise<void>;
}

export class StateWriter extends Component {
  private timer: number | null = null;
  private dirty = false;
  private paused = false;
  private discarded = false;
  private writing: Promise<void> | null = null;
  private flushAgain = false;

  constructor(
    private readonly el: HTMLElement,
    private readonly store: StateStore,
    private readonly targets: StateTarget[],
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
    if (this.hasPending) {
      this.dirty = true;
      this.schedule();
    }
  }

  onunload(): void {
    this.resume();
  }

  get hasPending(): boolean {
    const snapshot = this.store.getSnapshot();
    return this.targets.some((target) => target.isDirty(snapshot));
  }

  get inFlight(): Promise<void> | null {
    return this.writing;
  }

  pause(): void {
    this.paused = true;
    this.cancel();
  }

  resume(): void {
    this.paused = false;
    this.flushPending();
  }

  discardPending(): void {
    this.discarded = true;
    this.cancel();
  }

  private flushPending(): void {
    this.cancel();
    if (this.hasPending) this.dirty = true;
    this.flush();
  }

  private schedule(): void {
    if (this.paused || this.discarded) return;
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

  private flush(): void {
    if (!this.dirty || this.discarded) return;
    if (this.writing) {
      this.flushAgain = true;
      return;
    }
    this.writing = this.writePending().finally(() => {
      this.writing = null;
      if (this.flushAgain && !this.paused) this.flush();
    });
  }

  private readonly canWrite = () => !this.paused && !this.discarded;

  private async writePending(): Promise<void> {
    this.flushAgain = false;
    this.dirty = false;
    const snapshot = this.store.getSnapshot();
    for (const target of this.targets) {
      if (!this.canWrite()) return;
      if (target.isDirty(snapshot)) await target.write(snapshot, this.canWrite);
    }
  }
}

function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof Node)) return false;
  return (
    target.instanceOf(HTMLTextAreaElement) ||
    (target.instanceOf(HTMLInputElement) && target.type === 'text')
  );
}
