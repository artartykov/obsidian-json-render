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

  onunload(): void {
    this.cancel();
    void this.flush();
  }

  private schedule(): void {
    this.cancel();
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (!this.isTyping()) void this.flush();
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

  private async flush(): Promise<void> {
    if (!this.dirty) return;
    this.dirty = false;
    const snapshot = this.store.getSnapshot();
    await Promise.all(
      this.targets
        .filter((target) => target.isDirty(snapshot))
        .map((target) => target.write(snapshot)),
    );
  }
}

function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof Node)) return false;
  return (
    target.instanceOf(HTMLTextAreaElement) ||
    (target.instanceOf(HTMLInputElement) && target.type === 'text')
  );
}
