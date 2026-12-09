import type { MarkdownViewModeType } from 'obsidian';
import type { LiveBlock } from './live-block';
import { copyModeOf } from './mode';

const HANDOFF_TIMEOUT_MS = 2000;

export interface Placement {
  view: HTMLElement | null;
  mode: MarkdownViewModeType | null;
  fromEditor: boolean;
}

export interface CopyRef {
  sourcePath: string;
  source: string;
  docId: string;
  section: number | null;
  placement: Placement;
}

interface Offer extends Placement {
  live: LiveBlock;
  docId: string;
  section: number | null;
  timer: number;
}

const pending = new Map<string, Offer[]>();
const readingDocIds = new Set<string>();

const keyOf = (sourcePath: string, source: string) => `${sourcePath}\n${source}`;

export function placementOf(containerEl: HTMLElement): Placement {
  const mode = copyModeOf(containerEl);
  return {
    view: containerEl.closest('.workspace-leaf-content'),
    mode,
    fromEditor: !(containerEl.isConnected && mode === 'preview'),
  };
}

export function rememberView(docId: string, placement: Placement): void {
  if (!placement.fromEditor) readingDocIds.add(docId);
}

export function offerHandoff(copy: CopyRef, live: LiveBlock): void {
  if (live.destroyed) return;
  discardOffers(live);
  const key = keyOf(copy.sourcePath, copy.source);
  const offer: Offer = {
    ...copy.placement,
    live,
    docId: copy.docId,
    section: copy.section,
    timer: window.setTimeout(() => {
      removeOffer(key, offer);
      if (live.owner === null) live.destroy();
    }, HANDOFF_TIMEOUT_MS),
  };
  pending.set(key, [...(pending.get(key) ?? []), offer]);
}

export function takeHandoff(copy: CopyRef): LiveBlock | null {
  const key = keyOf(copy.sourcePath, copy.source);
  const offers = pending.get(key) ?? [];
  const modeOffers = offers.filter((candidate) => takesOverMode(candidate, copy.placement));
  const editorOffers = offers.filter(
    (candidate) => candidate.fromEditor && candidate.view === copy.placement.view,
  );
  const sectionOffers = offers.filter(
    (candidate) =>
      copy.section !== null &&
      candidate.section === copy.section &&
      candidate.view !== null &&
      candidate.view === copy.placement.view,
  );
  const offer =
    sectionOffers.find((candidate) => candidate.docId === copy.docId) ??
    sectionOffers[0] ??
    offers.find((candidate) => candidate.docId === copy.docId) ??
    modeOffers[0] ??
    (readingDocIds.has(copy.docId)
      ? undefined
      : (pickBySection(editorOffers, copy.section) ?? editorOffers[0]));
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

function pickBySection(offers: Offer[], section: number | null): Offer | undefined {
  return section === null ? undefined : offers.find((offer) => offer.section === section);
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
