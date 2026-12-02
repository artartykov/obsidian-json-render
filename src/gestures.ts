import {
  useEffect,
  useRef,
  type DOMAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { PORTAL_OWNER_ATTR } from './shadcn/portal';

export interface GestureHandlers {
  press: (() => void) | null;
  contextMenu: (() => void) | null;
}

const LONG_PRESS_MS = 500;
const LONG_PRESS_SLOP_PX = 10;
const LONG_PRESS_MENU_DEDUPE_MS = 1000;
const KEY_MENU_DEDUPE_MS = 300;
const KEY_CLICK_MS = 500;

const INTERACTIVE_ROLES = [
  'button',
  'link',
  'checkbox',
  'switch',
  'radio',
  'tab',
  'menuitem',
  'option',
  'combobox',
  'slider',
  'spinbutton',
  'textbox',
];

const EDITABLE = 'input, textarea, [contenteditable=""], [contenteditable="true"]';

const CLICK_CONTROLS = [
  'button',
  'a[href]',
  'select',
  'summary',
  EDITABLE,
  ...INTERACTIVE_ROLES.map((role) => `[role="${role}"]`),
].join(',');

export const CONTROLS = `${CLICK_CONTROLS}, [tabindex]:not([tabindex="-1"])`;

export const INTERACTIVE_ROLE_SET = new Set(INTERACTIVE_ROLES);

const PORTAL_PANELS = '[role="dialog"], [role="alertdialog"]';

export const PRESSABLE_ATTR = 'data-json-render-pressable';

const handled = new WeakSet<Event>();

interface Gestures {
  ref: RefObject<HTMLDivElement | null>;
  listeners: DOMAttributes<HTMLDivElement>;
}

export function useGestures(handlers: GestureHandlers, owner: string): Gestures {
  const ref = useRef<HTMLDivElement>(null);
  const current = useRef(handlers);
  current.current = handlers;
  const state = useRef({
    timer: null as number | null,
    origin: null as { x: number; y: number } | null,
    skipMenuUntil: 0,
    keyMenu: false,
    keyClickUntil: 0,
    spacePressed: false,
    pointerPressed: false,
    suppressClick: false,
    pointerUsed: false,
  }).current;

  const cancelLongPress = () => {
    if (state.timer !== null) window.clearTimeout(state.timer);
    state.timer = null;
    state.origin = null;
  };

  useEffect(() => cancelLongPress, []);

  const scope = (event: Event): Element | null => {
    const wrapper = ref.current;
    return wrapper ? scopeOf(event, wrapper, owner) : null;
  };

  const used = (event: Event, area: Element, controls: string): boolean =>
    usedBy(event, area, ref.current, controls);

  const pressTarget = (event: Event, area: Element) => keyTarget(event, area, ref.current);

  const listeners: DOMAttributes<HTMLDivElement> = {
    onClickCapture: (event: MouseEvent) => {
      if (!state.suppressClick || event.detail === 0) return;
      state.suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    },

    onClick: (event: MouseEvent) => {
      const native = event.nativeEvent;
      const { press } = current.current;
      const area = scope(native);
      if (!press || !area || handled.has(native) || event.button !== 0) return;
      handled.add(native);
      if (event.detail === 0 && performance.now() < state.keyClickUntil) {
        state.keyClickUntil = 0;
        return;
      }
      if (state.pointerPressed && event.detail > 0) {
        state.pointerPressed = false;
        return;
      }
      const ownControl = boxOf(native, ref.current)?.matches(CLICK_CONTROLS) ?? false;
      const pointerUsed = state.pointerUsed && event.detail > 0 && !ownControl;
      state.pointerUsed = false;
      if (pointerUsed || used(native, area, CLICK_CONTROLS) || selectingText(area)) return;
      press();
    },

    onKeyDown: (event: KeyboardEvent) => {
      const native = event.nativeEvent;
      const area = scope(native);
      if (!area || handled.has(native)) return;
      const { press, contextMenu } = current.current;
      if (contextMenu && isMenuKey(event)) {
        if (used(native, area, EDITABLE)) return;
        handled.add(native);
        event.preventDefault();
        event.stopPropagation();
        state.keyMenu = true;
        state.skipMenuUntil = performance.now() + KEY_MENU_DEDUPE_MS;
        contextMenu();
        return;
      }
      if (!press || (event.key !== 'Enter' && event.key !== ' ')) return;
      const target = pressTarget(native, area);
      if (!target) return;
      handled.add(native);
      const taken = event.defaultPrevented;
      if (target === 'plain') event.preventDefault();
      state.spacePressed = event.key === ' ' && target === 'native' && taken;
      if (event.key !== 'Enter' && !state.spacePressed) return;
      if (target === 'native') state.keyClickUntil = performance.now() + KEY_CLICK_MS;
      press();
    },

    onKeyUp: (event: KeyboardEvent) => {
      const native = event.nativeEvent;
      if (state.keyMenu && (event.key === 'ContextMenu' || event.key === 'F10')) {
        state.keyMenu = false;
        state.skipMenuUntil = performance.now() + KEY_MENU_DEDUPE_MS;
        event.preventDefault();
        return;
      }
      const { press } = current.current;
      const area = scope(native);
      if (event.key === ' ' && state.spacePressed) {
        state.spacePressed = false;
        return;
      }
      if (!press || !area || handled.has(native) || event.key !== ' ') return;
      const target = pressTarget(native, area);
      if (!target) return;
      handled.add(native);
      if (target === 'native') state.keyClickUntil = performance.now() + KEY_CLICK_MS;
      press();
    },

    onContextMenu: (event: MouseEvent) => {
      const native = event.nativeEvent;
      const { contextMenu } = current.current;
      const area = scope(native);
      if (!contextMenu || !area || handled.has(native) || used(native, area, EDITABLE)) return;
      handled.add(native);
      event.preventDefault();
      event.stopPropagation();
      if (performance.now() < state.skipMenuUntil) {
        state.skipMenuUntil = 0;
        return;
      }
      if (state.origin !== null) state.suppressClick = true;
      cancelLongPress();
      contextMenu();
    },

    onPointerDown: (event: PointerEvent) => {
      const native = event.nativeEvent;
      const area = scope(native);
      if (!area) return;
      state.suppressClick = false;
      state.pointerUsed = event.defaultPrevented;
      state.pointerPressed = false;
      const { press } = current.current;
      const ownControl = boxOf(native, ref.current)?.matches(CLICK_CONTROLS) ?? false;
      if (press && ownControl && event.defaultPrevented && event.button === 0) {
        state.pointerPressed = true;
        press();
      }
      if (event.pointerType === 'mouse' || !current.current.contextMenu) return;
      if (handled.has(native) || used(native, area, EDITABLE)) return;
      handled.add(native);
      cancelLongPress();
      state.origin = { x: event.clientX, y: event.clientY };
      state.timer = window.setTimeout(() => {
        state.timer = null;
        state.suppressClick = true;
        clearSelection(area);
        state.skipMenuUntil = performance.now() + LONG_PRESS_MENU_DEDUPE_MS;
        current.current.contextMenu?.();
      }, LONG_PRESS_MS);
    },

    onPointerMove: (event: PointerEvent) => {
      const { origin } = state;
      if (origin === null) return;
      if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > LONG_PRESS_SLOP_PX)
        cancelLongPress();
    },

    onPointerUp: cancelLongPress,
    onPointerCancel: cancelLongPress,
  };

  return { ref, listeners };
}

function scopeOf(event: Event, wrapper: HTMLElement, owner: string): Element | null {
  const path = event.composedPath();
  if (path.includes(wrapper)) return wrapper;
  if (wrapper.firstElementChild) return null;
  let panel: Element | null = null;
  for (const node of path) {
    if (!(node instanceof Element)) continue;
    if (!panel && node.matches(PORTAL_PANELS)) panel = node;
    if (node.hasAttribute(PORTAL_OWNER_ATTR))
      return node.getAttribute(PORTAL_OWNER_ATTR) === owner ? panel : null;
  }
  return null;
}

function boxOf(event: Event, wrapper: HTMLElement | null): Element | null {
  for (const node of event.composedPath()) {
    if (node instanceof Element && node.parentElement === wrapper) return node;
  }
  return null;
}

function usedBy(
  event: Event,
  area: Element,
  wrapper: HTMLElement | null,
  controls: string,
): boolean {
  for (const node of event.composedPath()) {
    if (node === area || !(node instanceof Element)) break;
    if (node.parentElement === wrapper) break;
    if (node.hasAttribute(PRESSABLE_ATTR)) continue;
    if (node.tagName === 'LABEL') {
      if ((node as HTMLLabelElement).control) return true;
      continue;
    }
    if (node.matches(controls)) return true;
  }
  return false;
}

function isMenuKey(event: KeyboardEvent): boolean {
  return event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey);
}

function keyTarget(
  event: Event,
  area: Element,
  wrapper: HTMLElement | null,
): 'plain' | 'native' | null {
  const target = event.composedPath()[0];
  if (!(target instanceof Element) || target.matches(EDITABLE)) return null;
  if (target.hasAttribute(PRESSABLE_ATTR) || target === area) return 'plain';
  return target.parentElement === wrapper ? 'native' : null;
}

function selectionOf(area: Element): Selection | null {
  const root = area.getRootNode();
  const fromShadow = root.instanceOf(ShadowRoot) ? shadowSelection(root) : null;
  return fromShadow ?? area.doc.getSelection();
}

function shadowSelection(root: ShadowRoot): Selection | null {
  const getter = (root as ShadowRoot & { getSelection?: () => Selection | null }).getSelection;
  return getter ? getter.call(root) : null;
}

function selectingText(area: Element): boolean {
  const selection = selectionOf(area);
  if (!selection || selection.isCollapsed || selection.toString().trim() === '') return false;
  const anchor = selection.anchorNode;
  return anchor !== null && area.contains(anchor);
}

function clearSelection(area: Element): void {
  if (selectingText(area)) selectionOf(area)?.removeAllRanges();
}
