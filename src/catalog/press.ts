import type { EventHandle } from '@json-render/react';
import type { MouseEvent } from 'react';

const NESTED_CONTROLS = [
  '[data-pressable]',
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  'label[for]',
  'summary',
  '[contenteditable]',
  '[role="button"]',
  '[role="checkbox"]',
  '[role="combobox"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="radio"]',
  '[role="slider"]',
  '[role="switch"]',
  '[role="tab"]',
  '[data-slot="slider"]',
].join(',');

interface PressProps {
  'data-pressable'?: '';
  onClick?: (event: MouseEvent<HTMLElement>) => void;
}

export function pressProps(press: EventHandle): PressProps {
  if (!press.bound) return {};
  return {
    'data-pressable': '',
    onClick: (event) => {
      if (fromNestedControl(event)) return;
      if (press.shouldPreventDefault) event.preventDefault();
      press.emit();
    },
  };
}

function fromNestedControl(event: MouseEvent<HTMLElement>): boolean {
  const area = event.currentTarget;
  const target = event.target as Element;
  if (!area.contains(target)) return true;
  const control = target.closest(NESTED_CONTROLS);
  return control !== null && control !== area && area.contains(control);
}
