import type { MarkdownPostProcessorContext, MarkdownSectionInformation } from 'obsidian';
import { isUniqueSpecBeforeWrite, relocateBlockSection } from '../state/block-section';
import type { BlockSession } from './session';
import type { BlockView } from './view-mode';

const HANDOFF_TIMEOUT_MS = 2000;

export interface BlockLocation {
  readonly container: HTMLElement;
  readonly ctx: MarkdownPostProcessorContext;
  readonly renderedSource: string;
  readonly view: BlockView | null;
}

interface Offer {
  readonly location: BlockLocation;
  readonly section: MarkdownSectionInformation;
  readonly writtenSource: string;
  readonly modeChanged: boolean;
  readonly timer: number;
}

const pending = new Map<BlockSession, Offer>();

export function offerHandoff(session: BlockSession): void {
  offer(session, pending.get(session)?.modeChanged ?? false);
}

export function offerModeHandoff(session: BlockSession): void {
  const view = session.location.view;
  if (
    !view ||
    view.embedded ||
    !isTabOpen(view) ||
    view.tab.file?.path !== session.location.ctx.sourcePath
  )
    return;
  offer(session, true);
}

export function closeTabHandoffs(view: BlockView): void {
  if (isTabOpen(view)) return;
  for (const [session, offer] of pending) {
    const origin = offer.location.view;
    if (origin?.tab === view.tab && origin.file === view.file) session.end();
  }
}

function isTabOpen(view: BlockView): boolean {
  return view.tab.containerEl.isConnected && view.tab.file === view.file;
}

export function isOffered(session: BlockSession): boolean {
  return pending.has(session);
}

export function cancelHandoff(session: BlockSession): void {
  const offer = pending.get(session);
  if (!offer) return;
  window.clearTimeout(offer.timer);
  pending.delete(session);
}

export function takeHandoff(location: BlockLocation): BlockSession | null {
  if (pending.size === 0) return null;
  const section = location.ctx.getSectionInfo(location.container);
  if (!section) return null;
  const view = location.view;
  const text = view && !view.embedded ? view.tab.getViewData() : section.text;
  for (const [session, offer] of pending) {
    if (!matchesViewContext(offer, location)) continue;
    const current = relocateBlockSection(offer.section, offer.writtenSource, text);
    if (!current) {
      if (offer.modeChanged && text === section.text) session.end();
      continue;
    }
    if (!matchesCopy(offer, location, section, current)) continue;
    cancelHandoff(session);
    session.detachOwner();
    return session;
  }
  return null;
}

function matchesViewContext(offer: Offer, location: BlockLocation): boolean {
  const from = offer.location;
  if (
    from.ctx.sourcePath !== location.ctx.sourcePath ||
    from.container.doc !== location.container.doc ||
    from.view?.tab !== location.view?.tab
  )
    return false;
  if (from.ctx.docId === location.ctx.docId) return true;
  if (!from.view || !location.view || from.view.embedded || location.view.embedded) return false;
  return from.view.mode === location.view.mode || offer.modeChanged;
}

function matchesCopy(
  offer: Offer,
  location: BlockLocation,
  rendered: MarkdownSectionInformation,
  current: MarkdownSectionInformation,
): boolean {
  if (current.lineStart !== rendered.lineStart) return false;
  if (current.text === rendered.text) return location.renderedSource === offer.writtenSource;
  if (current.text !== offer.section.text) return false;
  if (location.renderedSource === offer.writtenSource) {
    const previous = relocateBlockSection(offer.section, offer.writtenSource, rendered.text);
    return previous?.lineStart === rendered.lineStart;
  }
  return isUniqueSpecBeforeWrite(rendered, current);
}

function offer(session: BlockSession, modeChanged: boolean): void {
  const section = session.section;
  if (!section) return;
  cancelHandoff(session);
  const timer = window.setTimeout(() => void session.expireHandoff(), HANDOFF_TIMEOUT_MS);
  pending.set(session, {
    location: session.location,
    section,
    writtenSource: session.persistedSource,
    modeChanged,
    timer,
  });
}
