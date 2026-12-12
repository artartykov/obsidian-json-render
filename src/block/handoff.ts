import type { Owners } from '../state/data-note';
import type { MarkdownView, TFile } from 'obsidian';
import type { LiveBlock } from './live-block';
import { shownMode } from './mode';

const HANDOFF_TIMEOUT_MS = 2000;

export interface ModeKey {
  tab: MarkdownView;
  file: TFile;
  line: number;
  source: string;
}

export type HandoffKey =
  ModeKey | (Omit<ModeKey, 'tab'> & { tab: null; doc: Document; docId: string });

export interface ModeHandoff {
  live: LiveBlock;
  source: string;
  owners: Owners;
  drain?: Promise<boolean>;
  invalid?: boolean;
}

export function matchesHandoffKey(a: HandoffKey, b: HandoffKey): boolean {
  return (
    a.tab === b.tab &&
    (a.tab !== null || b.tab !== null || (a.doc === b.doc && a.docId === b.docId)) &&
    a.file === b.file &&
    a.line === b.line &&
    a.source === b.source
  );
}

interface Offer {
  key: HandoffKey;
  handoff: ModeHandoff;
  timer: number;
}

const pending = new Map<LiveBlock, Offer>();

export function isOffered(live: LiveBlock): boolean {
  return pending.has(live);
}

export function cancelOffer(live: LiveBlock): void {
  const offer = pending.get(live);
  if (offer) window.clearTimeout(offer.timer);
  pending.delete(live);
}

function abandon(live: LiveBlock): void {
  cancelOffer(live);
  if (!live.owner) live.destroy();
}

export function offerHandoff(key: HandoffKey, handoff: ModeHandoff): void {
  const { live } = handoff;
  cancelOffer(live);
  if (live.destroyed) return;
  const offer: Offer = {
    key,
    handoff,
    timer: window.setTimeout(() => {
      if (pending.get(live) === offer) abandon(live);
    }, HANDOFF_TIMEOUT_MS),
  };
  pending.set(live, offer);
}

export function takeHandoff(key: HandoffKey): ModeHandoff | undefined {
  const matches = [...pending.values()].filter((offer) => matchesHandoffKey(offer.key, key));
  if (matches.length !== 1) {
    for (const { handoff } of matches) abandon(handoff.live);
    return;
  }
  const { handoff } = matches[0]!;
  cancelOffer(handoff.live);
  return handoff.live.destroyed ? undefined : handoff;
}

export function closeOffers(): void {
  for (const [live, { key }] of pending)
    if (key.tab && shownMode(key.tab, key.file) === null) abandon(live);
}
