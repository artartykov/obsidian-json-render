import type { Owners } from '../state/data-note';
import type { MarkdownView, TFile } from 'obsidian';
import type { LiveBlock } from './live-block';
import { shownMode } from './mode';

const HANDOFF_TIMEOUT_MS = 2000;

interface Offer {
  handoff: ModeHandoff;
  docId: string;
  fromEditor: boolean;
  timer: number;
}

const pending = new Map<string, Offer[]>();
const readingDocIds = new Set<string>();

const keyOf = (sourcePath: string, source: string) => `${sourcePath}\n${source}`;

function inReadingView(containerEl: HTMLElement): boolean {
  return containerEl.isConnected && !!containerEl.closest('.markdown-reading-view');
}

export function rememberView(docId: string, containerEl: HTMLElement): void {
  if (inReadingView(containerEl)) readingDocIds.add(docId);
}

function cancelHandoffs(live: LiveBlock): void {
  for (const [id, offers] of pending)
    for (const offer of offers)
      if (offer.handoff.live === live) {
        window.clearTimeout(offer.timer);
        removeOffer(id, offer);
      }
}

export function offerHandoff(
  sourcePath: string,
  docId: string,
  containerEl: HTMLElement,
  handoff: ModeHandoff,
): void {
  const { live, source } = handoff;
  if (live.destroyed || modeOffers.has(live)) return;
  const key = keyOf(sourcePath, source);
  cancelHandoffs(live);
  const offers = pending.get(key) ?? [];
  const offer: Offer = {
    handoff,
    docId,
    fromEditor: !inReadingView(containerEl),
    timer: window.setTimeout(() => {
      removeOffer(key, offer);
      if (live.owner === null) live.destroy();
    }, HANDOFF_TIMEOUT_MS),
  };
  pending.set(key, [...offers, offer]);
}

export function takeHandoff(
  sourcePath: string,
  source: string,
  docId: string,
): ModeHandoff | undefined {
  const key = keyOf(sourcePath, source);
  const offers = pending.get(key) ?? [];
  const offer =
    offers.find((candidate) => candidate.docId === docId) ??
    (readingDocIds.has(docId) ? undefined : offers.find((candidate) => candidate.fromEditor));
  if (!offer) return undefined;
  window.clearTimeout(offer.timer);
  removeOffer(key, offer);
  return offer.handoff.live.destroyed ? undefined : offer.handoff;
}

export function isOffered(live: LiveBlock): boolean {
  if (modeOffers.has(live)) return true;
  for (const offers of pending.values())
    if (offers.some((offer) => offer.handoff.live === live)) return true;
  return false;
}

function removeOffer(key: string, offer: Offer): void {
  const rest = (pending.get(key) ?? []).filter((candidate) => candidate !== offer);
  if (rest.length > 0) pending.set(key, rest);
  else pending.delete(key);
}

export interface ModeKey {
  tab: MarkdownView;
  file: TFile;
  line: number;
  source: string;
}

export interface ModeHandoff {
  live: LiveBlock;
  source: string;
  owners: Owners;
  drain?: Promise<boolean>;
  invalid?: boolean;
}

const modeOffers = new Map<
  LiveBlock,
  { key: Omit<ModeKey, 'source'>; handoff: ModeHandoff; timer: number }
>();

export function matchesModeKey(a: ModeKey, b: ModeKey): boolean {
  return a.tab === b.tab && a.file === b.file && a.line === b.line && a.source === b.source;
}

export function offerMode(key: ModeKey, handoff: ModeHandoff): void {
  const { live } = handoff;
  cancelModeOffer(live);
  cancelHandoffs(live);
  live.host.detach();
  live.portalHost.detach();
  const timer = window.setTimeout(() => {
    modeOffers.delete(live);
    if (live.owner === null) live.destroy();
  }, HANDOFF_TIMEOUT_MS);
  modeOffers.set(live, { key, handoff, timer });
}

export function takeMode(key: ModeKey): ModeHandoff | undefined {
  for (const [live, offer] of modeOffers) {
    if (!matchesModeKey({ ...offer.key, source: offer.handoff.source }, key)) continue;
    cancelModeOffer(live);
    return live.destroyed ? undefined : offer.handoff;
  }
  return undefined;
}

export function closeModeOffers(): void {
  for (const [live, { key }] of modeOffers) {
    if (shownMode(key.tab, key.file) !== null) continue;
    cancelModeOffer(live);
    live.destroy();
  }
}

function cancelModeOffer(live: LiveBlock): void {
  const offer = modeOffers.get(live);
  if (offer) window.clearTimeout(offer.timer);
  modeOffers.delete(live);
}
