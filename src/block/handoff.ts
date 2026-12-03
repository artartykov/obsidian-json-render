import type { LiveBlock } from './live-block';

const HANDOFF_TIMEOUT_MS = 2000;

interface Offer {
  live: LiveBlock;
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

export function offerHandoff(
  sourcePath: string,
  source: string,
  docId: string,
  containerEl: HTMLElement,
  live: LiveBlock,
): void {
  if (live.destroyed) return;
  const key = keyOf(sourcePath, source);
  const offers = (pending.get(key) ?? []).filter((offer) => offer.live !== live);
  const offer: Offer = {
    live,
    docId,
    fromEditor: !inReadingView(containerEl),
    timer: window.setTimeout(() => {
      removeOffer(key, offer);
      if (live.owner === null) live.destroy();
    }, HANDOFF_TIMEOUT_MS),
  };
  pending.set(key, [...offers, offer]);
}

export function takeHandoff(sourcePath: string, source: string, docId: string): LiveBlock | null {
  const key = keyOf(sourcePath, source);
  const offers = pending.get(key) ?? [];
  const offer =
    offers.find((candidate) => candidate.docId === docId) ??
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

function removeOffer(key: string, offer: Offer): void {
  const rest = (pending.get(key) ?? []).filter((candidate) => candidate !== offer);
  if (rest.length > 0) pending.set(key, rest);
  else pending.delete(key);
}
