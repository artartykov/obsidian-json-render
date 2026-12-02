import {
  useRef,
  type DOMAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { PORTAL_OWNER_ATTR } from './shadcn/portal';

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

interface Press {
  ref: RefObject<HTMLDivElement | null>;
  listeners: DOMAttributes<HTMLDivElement>;
}

export function usePress(press: () => void, owner: string): Press {
  const ref = useRef<HTMLDivElement>(null);
  const current = useRef(press);
  current.current = press;
  const state = useRef({
    keyClickUntil: 0,
    spacePressed: false,
    pointerPressed: false,
    pointerUsed: false,
  }).current;

  const scope = (event: Event): Element | null => {
    const wrapper = ref.current;
    return wrapper ? scopeOf(event, wrapper, owner) : null;
  };

  const pressTarget = (event: Event, area: Element) => keyTarget(event, area, ref.current);

  const listeners: DOMAttributes<HTMLDivElement> = {
    onClick: (event: MouseEvent) => {
      const native = event.nativeEvent;
      const area = scope(native);
      if (!area || handled.has(native) || event.button !== 0) return;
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
      if (pointerUsed || usedBy(native, area, ref.current, CLICK_CONTROLS) || selectingText(area))
        return;
      current.current();
    },

    onKeyDown: (event: KeyboardEvent) => {
      const native = event.nativeEvent;
      const area = scope(native);
      if (!area || handled.has(native) || (event.key !== 'Enter' && event.key !== ' ')) return;
      const target = pressTarget(native, area);
      if (!target) return;
      handled.add(native);
      const taken = event.defaultPrevented;
      if (target === 'plain') event.preventDefault();
      state.spacePressed = event.key === ' ' && target === 'native' && taken;
      if (event.key !== 'Enter' && !state.spacePressed) return;
      if (target === 'native') state.keyClickUntil = performance.now() + KEY_CLICK_MS;
      current.current();
    },

    onKeyUp: (event: KeyboardEvent) => {
      const native = event.nativeEvent;
      if (event.key === ' ' && state.spacePressed) {
        state.spacePressed = false;
        return;
      }
      const area = scope(native);
      if (!area || handled.has(native) || event.key !== ' ') return;
      const target = pressTarget(native, area);
      if (!target) return;
      handled.add(native);
      if (target === 'native') state.keyClickUntil = performance.now() + KEY_CLICK_MS;
      current.current();
    },

    onPointerDown: (event: PointerEvent) => {
      const native = event.nativeEvent;
      if (!scope(native)) return;
      state.pointerUsed = event.defaultPrevented;
      state.pointerPressed = false;
      const ownControl = boxOf(native, ref.current)?.matches(CLICK_CONTROLS) ?? false;
      if (ownControl && event.defaultPrevented && event.button === 0) {
        state.pointerPressed = true;
        current.current();
      }
    },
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
