import type { EventHandle } from '@json-render/react';
import { useEffect, type ReactNode } from 'react';
import {
  CONTROLS,
  INTERACTIVE_ROLE_SET,
  PRESSABLE_ATTR,
  useGestures,
  type GestureHandlers,
} from './gestures';

const PRESS_ATTR = 'data-json-render-press';
const CONTEXT_MENU_ATTR = 'data-json-render-context-menu';

const NATIVE_CONTROLS =
  'button, a[href], input, textarea, select, summary, [tabindex]:not([tabindex="-1"])';

interface Context {
  on: (event: string) => EventHandle;
}

type ComponentFn = (context: Context) => ReactNode;

export function withInteractions<T extends object>(
  components: T,
  ownEvents: Record<string, readonly string[] | undefined>,
): T {
  const entries = Object.entries(components as unknown as Record<string, ComponentFn>);
  return Object.fromEntries(
    entries.map(([name, component]) => [name, interactive(component, ownEvents[name] ?? [])]),
  ) as T;
}

function interactive(component: ComponentFn, ownEvents: readonly string[]): ComponentFn {
  const handle = (context: Context, event: string) => {
    const binding = context.on(event);
    return binding.bound && !ownEvents.includes(event) ? binding.emit : null;
  };
  return (context) => {
    const handlers = {
      press: handle(context, 'press'),
      contextMenu: handle(context, 'contextMenu'),
    };
    const rendered = component(context);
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
  const { ref, listeners } = useGestures(handlers);

  useEffect(() => {
    const box = ref.current?.firstElementChild;
    if (!(box instanceof HTMLElement)) return;
    return decorate(box, handlers);
  });

  return (
    <div ref={ref} style={{ display: 'contents' }} {...listeners}>
      {children}
    </div>
  );
}

function decorate(box: HTMLElement, handlers: GestureHandlers): () => void {
  const native = box.matches(NATIVE_CONTROLS);
  const before = { tabindex: box.getAttribute('tabindex'), role: box.getAttribute('role') };
  const marks = [
    ...(native ? [] : [PRESSABLE_ATTR]),
    ...(handlers.press ? [PRESS_ATTR] : []),
    ...(handlers.contextMenu ? [CONTEXT_MENU_ATTR] : []),
  ];
  for (const mark of marks) box.setAttribute(mark, '');
  if (!native) {
    box.setAttribute('tabindex', '0');
    const interactiveRole = before.role !== null && INTERACTIVE_ROLE_SET.has(before.role);
    if (!interactiveRole && !box.querySelector(CONTROLS)) box.setAttribute('role', 'button');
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
