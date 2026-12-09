import type { MarkdownViewModeType } from 'obsidian';
import type { LiveBlock } from './live-block';
import { copyModeOf } from './mode';

const HANDOFF_TIMEOUT_MS = 2000;

interface Offer {
  live: LiveBlock;
  docId: string;
  view: HTMLElement | null;
  mode: MarkdownViewModeType | null;
  fromEditor: boolean;
  timer: number;
}

const pending = new Map<string, Offer[]>();
const readingDocIds = new Set<string>();

const keyOf = (sourcePath: string, source: string) => `${sourcePath}\n${source}`;

function viewOf(containerEl: HTMLElement): HTMLElement | null {
  return containerEl.closest('.workspace-leaf-content');
}

function inReadingView(containerEl: HTMLElement): boolean {
  return containerEl.isConnected && copyModeOf(containerEl) === 'preview';
}

export function rememberView(docId: string, containerEl: HTMLElement): void {
  if (inReadingView(containerEl)) readingDocIds.add(docId);
}

export function offerHandoff(
  sourcePath: string,
  source: string,
  docId: string,
  containerEl: HTMLElement,
  live: LiveBlock,
): void {
  if (live.destroyed) return;
  discardOffers(live);
  const key = keyOf(sourcePath, source);
  const offer: Offer = {
    live,
    docId,
    view: viewOf(containerEl),
    mode: copyModeOf(containerEl),
    fromEditor: !inReadingView(containerEl),
    timer: window.setTimeout(() => {
      removeOffer(key, offer);
      if (live.owner === null) live.destroy();
    }, HANDOFF_TIMEOUT_MS),
  };
  pending.set(key, [...(pending.get(key) ?? []), offer]);
}

export function takeHandoff(
  sourcePath: string,
  source: string,
  docId: string,
  containerEl: HTMLElement,
): LiveBlock | null {
  const key = keyOf(sourcePath, source);
  const offers = pending.get(key) ?? [];
  const view = viewOf(containerEl);
  const mode = copyModeOf(containerEl);
  const offer =
    offers.find((candidate) => candidate.docId === docId) ??
    offers.find((candidate) => takesOverMode(candidate, view, mode)) ??
    (readingDocIds.has(docId) ? undefined : offers.find((candidate) => candidate.fromEditor));
  if (!offer) return null;
  window.clearTimeout(offer.timer);
  removeOffer(key, offer);
  return offer.live.destroyed ? null : offer.live;
}

export function isOffered(live: LiveBlock): boolean {
  for (const offers of pending.values())
    if (offers.some((offer) => offer.live === live)) return true;
  return false;
}

function takesOverMode(
  offer: Offer,
  view: HTMLElement | null,
  mode: MarkdownViewModeType | null,
): boolean {
  return (
    offer.view !== null &&
    offer.view === view &&
    offer.mode !== null &&
    mode !== null &&
    offer.mode !== mode
  );
}

function discardOffers(live: LiveBlock): void {
  for (const [key, offers] of pending) {
    const matches = offers.filter((offer) => offer.live === live);
    if (matches.length === 0) continue;
    for (const offer of matches) window.clearTimeout(offer.timer);
    const rest = offers.filter((offer) => offer.live !== live);
    if (rest.length > 0) pending.set(key, rest);
    else pending.delete(key);
  }
}

function removeOffer(key: string, offer: Offer): void {
  const rest = (pending.get(key) ?? []).filter((candidate) => candidate !== offer);
  if (rest.length > 0) pending.set(key, rest);
  else pending.delete(key);
}
