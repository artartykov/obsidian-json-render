import type {
  ComponentRegistry,
  ComponentRenderer,
  ComponentRenderProps,
} from '@json-render/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { attachGestures, PRESSABLE_ATTR, type GestureHandlers } from './gestures';

const PRESS_ATTR = 'data-json-render-press';
const CONTEXT_MENU_ATTR = 'data-json-render-context-menu';

const NATIVE_CONTROLS =
  'button, a[href], input, textarea, select, summary, [tabindex]:not([tabindex="-1"])';

export function withInteractions(
  registry: ComponentRegistry,
  ownEvents: Record<string, readonly string[] | undefined>,
): ComponentRegistry {
  return Object.fromEntries(
    Object.entries(registry).map(([name, component]) => [
      name,
      interactive(component, ownEvents[name] ?? []),
    ]),
  );
}

function interactive(
  Component: ComponentRenderer,
  ownEvents: readonly string[],
): ComponentRenderer {
  const handle = (props: ComponentRenderProps, event: string) => {
    const binding = props.on(event);
    return binding.bound && !ownEvents.includes(event) ? binding.emit : null;
  };
  return function Interactive(props: ComponentRenderProps) {
    const handlers = { press: handle(props, 'press'), contextMenu: handle(props, 'contextMenu') };
    const rendered = <Component {...props} />;
    if (!handlers.press && !handlers.contextMenu) return rendered;
    return <InteractionTarget handlers={handlers}>{rendered}</InteractionTarget>;
  };
}

function InteractionTarget({
  handlers,
  children,
}: {
  handlers: GestureHandlers;
  children: ReactNode;
}): ReactNode {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    return attachGestures(wrapper, () => handlersRef.current);
  }, []);

  useEffect(() => {
    const box = wrapperRef.current?.firstElementChild;
    if (!(box instanceof HTMLElement)) return;
    return decorate(box, handlers);
  });

  return (
    <div ref={wrapperRef} style={{ display: 'contents' }}>
      {children}
    </div>
  );
}

function decorate(box: HTMLElement, handlers: GestureHandlers): () => void {
  const native = box.matches(NATIVE_CONTROLS);
  const before = { tabindex: box.getAttribute('tabindex'), role: box.getAttribute('role') };
  const marks = [
    ...(native ? [] : [PRESSABLE_ATTR]),
    ...(!native && handlers.press ? [PRESS_ATTR] : []),
    ...(handlers.contextMenu ? [CONTEXT_MENU_ATTR] : []),
  ];
  for (const mark of marks) box.setAttribute(mark, '');
  if (!native) {
    box.setAttribute('tabindex', '0');
    if (before.role === null) box.setAttribute('role', 'button');
  }
  return () => {
    for (const mark of marks) box.removeAttribute(mark);
    restoreAttribute(box, 'tabindex', before.tabindex);
    restoreAttribute(box, 'role', before.role);
  };
}

function restoreAttribute(box: HTMLElement, name: string, value: string | null): void {
  if (value === null) box.removeAttribute(name);
  else box.setAttribute(name, value);
}
