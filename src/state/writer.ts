import type { StateStore } from '@json-render/core';
import { Component } from 'obsidian';

const WRITE_DELAY_MS = 500;

export type StateSnapshot = Record<string, unknown>;

export interface StateTarget {
  isDirty(snapshot: StateSnapshot): boolean;
  write(snapshot: StateSnapshot): Promise<void>;
}

export class StateWriter extends Component {
  private timer: number | null = null;
  private dirty = false;
  private pending?: Promise<void>;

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
    const snapshot = this.store.getSnapshot();
    if (this.targets.some((target) => target.isDirty(snapshot))) {
      this.dirty = true;
      this.schedule();
    }
  }

  get drained(): Promise<void> | undefined {
    return this.pending;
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

  private flush(): void {
    if (!this.dirty) return;
    this.dirty = false;
    const snapshot = this.store.getSnapshot();
    const write = async () => {
      for (const target of this.targets) {
        if (target.isDirty(snapshot)) await target.write(snapshot);
      }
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
