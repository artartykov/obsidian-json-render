const INTERACTIVE_ROLES = [
  'button',
  'link',
  'checkbox',
  'switch',
  'radio',
  'tab',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'treeitem',
  'gridcell',
  'searchbox',
  'scrollbar',
  'combobox',
  'slider',
  'spinbutton',
  'textbox',
];

export const CLICK_CONTROLS = [
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  'summary',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  ...INTERACTIVE_ROLES.map((role) => `[role="${role}"]`),
].join(',');

export const CONTROLS = `${CLICK_CONTROLS}, [tabindex]:not([tabindex="-1"])`;

export const PRESSABLE_ATTR = 'data-json-render-pressable';

function isElement(node: EventTarget | null | undefined): node is Element {
  return !!node && 'instanceOf' in node && (node as Node).instanceOf(Element);
}

export function isPressTarget(node: EventTarget | undefined): node is Element {
  return isElement(node) && node.hasAttribute(PRESSABLE_ATTR);
}

export function usedBy(event: Event, area: Element, controls: string): boolean {
  for (const node of event.composedPath()) {
    if (node === area || !isElement(node)) break;
    if (node.hasAttribute(PRESSABLE_ATTR)) continue;
    if (node.tagName === 'LABEL') {
      if (labelsInside(node, area)) return true;
      continue;
    }
    if (node.matches(controls)) return true;
  }
  return false;
}

export function onControl(event: Event, area: Element): boolean {
  for (const node of event.composedPath()) {
    if (node === area || !isElement(node)) break;
    if (node.tagName === 'LABEL' && labelsInside(node, area)) return true;
    if (!node.hasAttribute(PRESSABLE_ATTR) && node.matches(CLICK_CONTROLS)) return true;
  }
  return false;
}

function labelsInside(label: Element, area: Element): boolean {
  const control = (label as HTMLLabelElement).control;
  return control !== null && area.contains(control);
}
