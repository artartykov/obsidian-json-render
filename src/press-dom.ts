import { PORTAL_OWNER_ATTR } from './shadcn/portal';

export const INTERACTIVE_ROLES = [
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

export const BUTTON_INPUTS =
  '[type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="reset"]';

export const EDITABLE = `input:not(${BUTTON_INPUTS}, [type="range"], [type="color"], [type="file"]), textarea, [contenteditable=""], [contenteditable="true"]`;

export const CLICK_CONTROLS = [
  'button',
  'a[href]',
  'input',
  'select',
  'summary',
  EDITABLE,
  ...INTERACTIVE_ROLES.map((role) => `[role="${role}"]`),
].join(',');

export const CONTROLS = `${CLICK_CONTROLS}, [tabindex]:not([tabindex="-1"])`;

export const INTERACTIVE_ROLE_SET = new Set(INTERACTIVE_ROLES);

export const KEY_ACTIVATED = `button, summary, input:is(${BUTTON_INPUTS})`;

export const POPUP_TRIGGERS = '[aria-haspopup]:not([aria-haspopup="false"]), [role="combobox"]';

export const PORTAL_PANELS = '[role="dialog"], [role="alertdialog"]';

export const PRESSABLE_ATTR = 'data-json-render-pressable';

export function isElement(node: EventTarget | null | undefined): node is Element {
  return !!node && 'instanceOf' in node && (node as Node).instanceOf(Element);
}

export function scopeOf(event: Event, wrapper: HTMLElement, owner: string): Element | null {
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

export function boxOf(event: Event, wrapper: HTMLElement | null): Element | null {
  for (const node of event.composedPath()) {
    if (isElement(node) && node.parentElement === wrapper) return node;
  }
  return null;
}

export function usedBy(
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

export interface KeyTarget {
  kind: 'plain' | 'native';
  element: Element;
}

export function keyTarget(
  event: Event,
  key: string,
  area: Element,
  wrapper: HTMLElement | null,
  leaf: boolean,
): KeyTarget | null {
  const element = event.composedPath()[0];
  if (!isElement(element) || element.matches(EDITABLE)) return null;
  if (element.hasAttribute(PRESSABLE_ATTR) || element === area) return { kind: 'plain', element };
  const own = element.parentElement === wrapper || (leaf && !!wrapper?.contains(element));
  if (!own) return null;
  const clicks = element.matches(KEY_ACTIVATED) || (key === 'Enter' && element.matches('a[href]'));
  return { kind: clicks ? 'native' : 'plain', element };
}

export function forwardsToControl(event: Event, area: Element): boolean {
  for (const node of event.composedPath()) {
    if (node === area || !isElement(node)) break;
    if (node.tagName === 'LABEL') return (node as HTMLLabelElement).control !== null;
  }
  return false;
}

export function onControl(event: Event, area: Element): boolean {
  for (const node of event.composedPath()) {
    if (node === area || !isElement(node)) break;
    if (node.tagName === 'LABEL' && (node as HTMLLabelElement).control) return true;
    if (isControl(node)) return true;
  }
  return false;
}

export function opensPopup(event: Event): boolean {
  return event.composedPath().some((node) => isElement(node) && node.matches(POPUP_TRIGGERS));
}

export function isControl(node: Element): boolean {
  return !node.hasAttribute(PRESSABLE_ATTR) && node.matches(CLICK_CONTROLS);
}
