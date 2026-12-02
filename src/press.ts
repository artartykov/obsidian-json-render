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
const DRAG_SLOP_PX = 10;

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

const KEY_ACTIVATED =
  'button, summary, a[href], input:is([type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="reset"])';

const POPUP_TRIGGERS = '[aria-haspopup]:not([aria-haspopup="false"]), [role="combobox"]';

const PORTAL_PANELS = '[role="dialog"], [role="alertdialog"]';

export const PRESSABLE_ATTR = 'data-json-render-pressable';

const handled = new WeakSet<Event>();

interface Press {
  ref: RefObject<HTMLDivElement | null>;
  listeners: DOMAttributes<HTMLDivElement>;
}

export interface PressOptions {
  owner: string;
  leaf: boolean;
  preventDefault: boolean;
}

export function usePress(press: () => void | Promise<void>, options: PressOptions): Press {
  const { owner, leaf } = options;
  const ref = useRef<HTMLDivElement>(null);
  const current = useRef({ press, preventDefault: options.preventDefault });
  current.current = { press, preventDefault: options.preventDefault };
  const state = useRef({
    down: null as { x: number; y: number } | null,
    keyClickUntil: 0,
    spaceTarget: null as Element | null,
    spacePressed: false,
    pointerPressed: false,
    pointerUsed: false,
  }).current;

  const run = async () => {
    try {
      await current.current.press();
    } catch (error) {
      console.error(error);
    }
  };

  const fire = () => {
    void run();
  };

  const scope = (event: Event): Element | null => {
    const wrapper = ref.current;
    return wrapper ? scopeOf(event, wrapper, owner) : null;
  };

  const ownControl = (event: Event): boolean => {
    const box = boxOf(event, ref.current);
    return leaf || (box !== null && isControl(box));
  };

  const pressTarget = (event: Event, area: Element) => keyTarget(event, area, ref.current, leaf);

  const nested = (event: Event, area: Element): boolean =>
    leaf ? forwardsToControl(event, area) : usedBy(event, area, ref.current, CLICK_CONTROLS);

  const dragged = (event: MouseEvent): boolean => {
    const { down } = state;
    if (!down || event.detail === 0) return false;
    return Math.hypot(event.clientX - down.x, event.clientY - down.y) > DRAG_SLOP_PX;
  };

  const listeners: DOMAttributes<HTMLDivElement> = {
    onClickCapture: (event: MouseEvent) => {
      if (!current.current.preventDefault || event.button !== 0) return;
      const native = event.nativeEvent;
      const area = scope(native);
      if (area && !nested(native, area) && !dragged(event)) event.preventDefault();
    },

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
      const own = ownControl(native);
      const pointerUsed = state.pointerUsed && event.detail > 0 && !own;
      state.pointerUsed = false;
      const wasDragged = dragged(event);
      state.down = null;
      if (pointerUsed || wasDragged || nested(native, area)) return;
      if (!onControl(native, area) && selectingText(area)) return;
      fire();
    },

    onKeyDown: (event: KeyboardEvent) => {
      const native = event.nativeEvent;
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const area = scope(native);
      if (!area || handled.has(native)) return;
      const target = pressTarget(native, area);
      if (!target) return;
      handled.add(native);
      if (event.repeat) {
        if (target.kind === 'plain') event.preventDefault();
        return;
      }
      const taken = event.defaultPrevented;
      if (target.kind === 'plain' || current.current.preventDefault) event.preventDefault();
      const clickFollows = target.kind === 'native' && !event.defaultPrevented;
      if (event.key === ' ') {
        state.spacePressed = target.kind === 'native' && taken;
        state.spaceTarget = state.spacePressed ? null : target.element;
        if (!state.spacePressed) return;
      }
      if (clickFollows) state.keyClickUntil = performance.now() + KEY_CLICK_MS;
      fire();
    },

    onKeyUp: (event: KeyboardEvent) => {
      const native = event.nativeEvent;
      if (event.key !== ' ') return;
      const spaceTarget = state.spaceTarget;
      state.spaceTarget = null;
      if (state.spacePressed) {
        state.spacePressed = false;
        return;
      }
      const area = scope(native);
      if (!area || handled.has(native)) return;
      const target = pressTarget(native, area);
      if (!target || target.element !== spaceTarget) return;
      handled.add(native);
      if (current.current.preventDefault) event.preventDefault();
      else if (target.kind === 'native') state.keyClickUntil = performance.now() + KEY_CLICK_MS;
      fire();
    },

    onPointerDown: (event: PointerEvent) => {
      const native = event.nativeEvent;
      if (!scope(native)) return;
      state.down = { x: event.clientX, y: event.clientY };
      state.pointerUsed = event.defaultPrevented;
      state.pointerPressed = false;
      if (
        ownControl(native) &&
        opensPopup(native) &&
        event.defaultPrevented &&
        event.button === 0
      ) {
        state.pointerPressed = true;
        fire();
      }
    },
  };

  return { ref, listeners };
}

function isElement(node: EventTarget | null | undefined): node is Element {
  return !!node && 'instanceOf' in node && (node as Node).instanceOf(Element);
}

function scopeOf(event: Event, wrapper: HTMLElement, owner: string): Element | null {
  const path = event.composedPath();
  if (path.includes(wrapper)) return wrapper;
  if (wrapper.firstElementChild) return null;
  let panel: Element | null = null;
  for (const node of path) {
    if (!isElement(node)) continue;
    if (!panel && node.matches(PORTAL_PANELS)) panel = node;
    if (node.hasAttribute(PORTAL_OWNER_ATTR))
      return node.getAttribute(PORTAL_OWNER_ATTR) === owner ? panel : null;
  }
  return null;
}

function boxOf(event: Event, wrapper: HTMLElement | null): Element | null {
  for (const node of event.composedPath()) {
    if (isElement(node) && node.parentElement === wrapper) return node;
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
    if (node === area || !isElement(node)) break;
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

interface KeyTarget {
  kind: 'plain' | 'native';
  element: Element;
}

function keyTarget(
  event: Event,
  area: Element,
  wrapper: HTMLElement | null,
  leaf: boolean,
): KeyTarget | null {
  const element = event.composedPath()[0];
  if (!isElement(element) || element.matches(EDITABLE)) return null;
  if (element.hasAttribute(PRESSABLE_ATTR) || element === area) return { kind: 'plain', element };
  const own = element.parentElement === wrapper || (leaf && !!wrapper?.contains(element));
  if (!own) return null;
  return { kind: element.matches(KEY_ACTIVATED) ? 'native' : 'plain', element };
}

function forwardsToControl(event: Event, area: Element): boolean {
  for (const node of event.composedPath()) {
    if (node === area || !isElement(node)) break;
    if (node.tagName === 'LABEL') return (node as HTMLLabelElement).control !== null;
  }
  return false;
}

function onControl(event: Event, area: Element): boolean {
  for (const node of event.composedPath()) {
    if (node === area || !isElement(node)) break;
    if (node.tagName === 'LABEL' && (node as HTMLLabelElement).control) return true;
    if (isControl(node)) return true;
  }
  return false;
}

function opensPopup(event: Event): boolean {
  return event.composedPath().some((node) => isElement(node) && node.matches(POPUP_TRIGGERS));
}

function isControl(node: Element): boolean {
  return !node.hasAttribute(PRESSABLE_ATTR) && node.matches(CLICK_CONTROLS);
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
  const root = area.getRootNode();
  if (root.instanceOf(ShadowRoot) && 'getComposedRanges' in selection) {
    try {
      const ranges = selection.getComposedRanges({ shadowRoots: [root] });
      return ranges.some((range) => !range.collapsed && area.contains(range.startContainer));
    } catch {
      return anchoredIn(selection, area);
    }
  }
  return anchoredIn(selection, area);
}

function anchoredIn(selection: Selection, area: Element): boolean {
  const anchor = selection.anchorNode;
  return anchor !== null && area.contains(anchor);
}
