import type { MarkdownViewModeType } from 'obsidian';
import type { LiveBlock } from './live-block';
import { copyModeOf } from './mode';

const HANDOFF_TIMEOUT_MS = 2000;

interface Placement {
  view: HTMLElement | null;
  mode: MarkdownViewModeType | null;
  fromEditor: boolean;
}

interface Offer extends Placement {
  live: LiveBlock;
  docId: string;
  timer: number;
}

const pending = new Map<string, Offer[]>();
const readingDocIds = new Set<string>();

const keyOf = (sourcePath: string, source: string) => `${sourcePath}\n${source}`;

function placementOf(containerEl: HTMLElement): Placement {
  const mode = copyModeOf(containerEl);
  return {
    view: containerEl.closest('.workspace-leaf-content'),
    mode,
    fromEditor: !(containerEl.isConnected && mode === 'preview'),
  };
}

export function rememberView(docId: string, containerEl: HTMLElement): void {
  if (!placementOf(containerEl).fromEditor) readingDocIds.add(docId);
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
    ...placementOf(containerEl),
    live,
    docId,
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
  const placement = placementOf(containerEl);
  const offer =
    offers.find((candidate) => candidate.docId === docId) ??
    offers.find((candidate) => takesOverMode(candidate, placement)) ??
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

function takesOverMode(offer: Offer, placement: Placement): boolean {
  return (
    offer.view !== null &&
    offer.view === placement.view &&
    offer.mode !== null &&
    placement.mode !== null &&
    offer.mode !== placement.mode
  );
}

function discardOffers(live: LiveBlock): void {
  for (const [key, offers] of pending) {
    for (const offer of offers) if (offer.live === live) window.clearTimeout(offer.timer);
    retainOffers(key, (offer) => offer.live !== live);
  }
}

function removeOffer(key: string, offer: Offer): void {
  retainOffers(key, (candidate) => candidate !== offer);
}

function retainOffers(key: string, keep: (offer: Offer) => boolean): void {
  const rest = (pending.get(key) ?? []).filter(keep);
  if (rest.length > 0) pending.set(key, rest);
  else pending.delete(key);
}
