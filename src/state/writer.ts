import type { StateStore } from '@json-render/core';
import { Component, Notice } from 'obsidian';
import type { DataSync } from './data-sync';
import type { InlineState } from './inline';

const WRITE_DELAY_MS = 500;

export type WriteResult = 'accepted' | 'retry' | 'rejected';
export type StateSnapshot = Record<string, unknown>;

export class StateWriter extends Component {
  private timer: number | null = null;
  private dirty = false;
  private invalid = false;
  private pending?: Promise<boolean>;
  private notice?: Notice;
  private recovery?: HTMLTextAreaElement;
  private stopped = false;

  constructor(
    private readonly el: HTMLElement,
    private readonly store: StateStore,
    private readonly inline: InlineState,
    private readonly data: DataSync,
    private readonly onRejected: () => void,
  ) {
    super();
  }

  onload(): void {
    this.register(
      this.store.subscribe(() => {
        if (this.recovery) this.recovery.value = this.data.recovery(this.store.getSnapshot());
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

  get drained(): Promise<boolean> | undefined {
    return this.pending;
  }

  invalidate(): void {
    if (!this.isDirty(this.store.getSnapshot())) this.clearNotice();
    else if (!this.invalid || !this.notice)
      this.report(
        this.data.validationError ?? 'The block or its data notes could not be verified.',
        false,
      );
    this.invalid = true;
    this.data.cancel();
    this.cancel();
  }

  onunload(): void {
    this.stopped = true;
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
    return this.inline.isDirty(snapshot) || this.data.isDirty(snapshot);
  }

  private clearNotice(): void {
    this.notice?.hide();
    this.notice = undefined;
    this.recovery = undefined;
  }

  private report(reason: string, retry: boolean): void {
    this.notice?.hide();
    const values = this.data.recovery(this.store.getSnapshot());
    const notice = new Notice(
      `JSON Render could not save ${this.data.source?.path ?? 'the block'}. ${reason} Copy the current values for recovery.`,
      0,
    );
    this.notice = notice;
    const recovery = notice.messageEl.createEl('textarea', {
      text: values,
      attr: { 'aria-label': 'Current block values', readonly: '' },
    });
    this.recovery = recovery;
    recovery.onclick = (event) => {
      event.stopPropagation();
      recovery.select();
    };
    if (retry && !this.stopped)
      notice.messageEl.createEl('button', { text: 'Retry save' }).addEventListener('click', () => {
        if (this.invalid || this.stopped || this.notice !== notice) return;
        this.cancel();
        this.flush();
      });
  }

  private flush(): void {
    if (this.invalid || !this.dirty) return;
    this.dirty = false;
    const write = async () => {
      if (this.invalid) return false;
      const snapshot = this.store.getSnapshot();
      try {
        if (
          this.isDirty(snapshot) &&
          !(await this.data.write(this.data.capture(snapshot), this.inline.prepare(snapshot)))
        ) {
          const rejected = !this.invalid;
          this.invalidate();
          if (rejected) this.onRejected();
          return false;
        }
        this.clearNotice();
        return true;
      } catch (error) {
        if (this.invalid) return false;
        if (this.isDirty(this.store.getSnapshot())) {
          this.dirty = true;
          this.report(error instanceof Error ? error.message : String(error), true);
        } else {
          this.clearNotice();
        }
        if (this.stopped) this.onRejected();
        return false;
      } finally {
        if (!this.invalid && !this.stopped) this.data.refreshRevertedKeys(this.store.getSnapshot());
      }
    };
    const pending = (this.pending?.then((ok) => ok && write()) ?? write()).finally(() => {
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
