export interface GestureHandlers {
  press: (() => void) | null;
  contextMenu: (() => void) | null;
}

const LONG_PRESS_MS = 500;
const LONG_PRESS_SLOP_PX = 10;

const CLICK_CONTROLS = [
  'button',
  'a[href]',
  'input',
  'textarea',
  'select',
  'label',
  'summary',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  ...[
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
  ].map((role) => `[role="${role}"]`),
].join(',');

const MENU_CONTROLS = 'input, textarea, [contenteditable=""], [contenteditable="true"]';

export const PRESSABLE_ATTR = 'data-json-render-pressable';

const handled = new WeakSet<Event>();

export function attachGestures(wrapper: HTMLElement, handlers: () => GestureHandlers): () => void {
  let timer: number | null = null;
  let origin: { x: number; y: number } | null = null;
  let longPressAt = -Infinity;
  let suppressClick = false;

  const cancelLongPress = () => {
    if (timer !== null) window.clearTimeout(timer);
    timer = null;
    origin = null;
  };

  const onClickCapture = (event: MouseEvent) => {
    if (!suppressClick) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const onClick = (event: MouseEvent) => {
    const { press } = handlers();
    if (!press || handled.has(event) || event.button !== 0) return;
    handled.add(event);
    if (usedBy(event, wrapper, CLICK_CONTROLS) || selectingText(wrapper)) return;
    press();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const { press } = handlers();
    if (!press || handled.has(event) || !isPressableTarget(event)) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    handled.add(event);
    if (event.key === 'Enter') press();
  };

  const onKeyUp = (event: KeyboardEvent) => {
    const { press } = handlers();
    if (!press || handled.has(event) || event.key !== ' ' || !isPressableTarget(event)) return;
    handled.add(event);
    press();
  };

  const onContextMenu = (event: MouseEvent) => {
    const { contextMenu } = handlers();
    if (!contextMenu || handled.has(event) || usedBy(event, wrapper, MENU_CONTROLS)) return;
    handled.add(event);
    event.preventDefault();
    event.stopPropagation();
    if (performance.now() - longPressAt < LONG_PRESS_MS * 2) return;
    if (origin !== null) suppressClick = true;
    cancelLongPress();
    contextMenu();
  };

  const onPointerDown = (event: PointerEvent) => {
    suppressClick = false;
    if (event.pointerType !== 'touch' || !handlers().contextMenu || handled.has(event)) return;
    if (usedBy(event, wrapper, MENU_CONTROLS)) return;
    handled.add(event);
    cancelLongPress();
    origin = { x: event.clientX, y: event.clientY };
    timer = window.setTimeout(() => {
      timer = null;
      longPressAt = performance.now();
      suppressClick = true;
      clearSelection(wrapper);
      handlers().contextMenu?.();
    }, LONG_PRESS_MS);
  };

  const onPointerMove = (event: PointerEvent) => {
    if (origin === null) return;
    if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > LONG_PRESS_SLOP_PX)
      cancelLongPress();
  };

  const listeners: [string, EventListener][] = [
    ['click', onClick as EventListener],
    ['keydown', onKeyDown as EventListener],
    ['keyup', onKeyUp as EventListener],
    ['contextmenu', onContextMenu as EventListener],
    ['pointerdown', onPointerDown as EventListener],
    ['pointermove', onPointerMove as EventListener],
    ['pointerup', cancelLongPress],
    ['pointercancel', cancelLongPress],
  ];
  for (const [type, listener] of listeners) wrapper.addEventListener(type, listener);
  wrapper.addEventListener('click', onClickCapture as EventListener, true);
  return () => {
    cancelLongPress();
    for (const [type, listener] of listeners) wrapper.removeEventListener(type, listener);
    wrapper.removeEventListener('click', onClickCapture as EventListener, true);
  };
}

function usedBy(event: Event, wrapper: HTMLElement, controls: string): boolean {
  for (const node of event.composedPath()) {
    if (node === wrapper) return false;
    if (!(node instanceof Element)) continue;
    if (node.hasAttribute(PRESSABLE_ATTR)) continue;
    if (node.matches(controls)) return true;
  }
  return false;
}

function isPressableTarget(event: KeyboardEvent): boolean {
  const target = event.composedPath()[0];
  return target instanceof Element && target.hasAttribute(PRESSABLE_ATTR);
}

function selectionOf(wrapper: HTMLElement): Selection | null {
  const root = wrapper.getRootNode();
  const fromShadow = root.instanceOf(ShadowRoot) ? shadowSelection(root) : null;
  return fromShadow ?? wrapper.doc.getSelection();
}

function shadowSelection(root: ShadowRoot): Selection | null {
  const getter = (root as ShadowRoot & { getSelection?: () => Selection | null }).getSelection;
  return getter ? getter.call(root) : null;
}

function selectingText(wrapper: HTMLElement): boolean {
  const selection = selectionOf(wrapper);
  if (!selection || selection.isCollapsed || selection.toString().trim() === '') return false;
  const anchor = selection.anchorNode;
  return anchor !== null && wrapper.contains(anchor);
}

function clearSelection(wrapper: HTMLElement): void {
  if (selectingText(wrapper)) selectionOf(wrapper)?.removeAllRanges();
}
