import type { EventHandle } from '@json-render/react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import {
  CONTROLS,
  INTERACTIVE_ROLE_SET,
  PRESSABLE_ATTR,
  useGestures,
  type GestureHandlers,
} from './gestures';
import { PortalOwnerContext } from './shadcn/portal';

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
  const owner = useId();
  const { ref, listeners } = useGestures(handlers, owner);
  const decoration = useRef<Decoration | null>(null);
  const hasPress = handlers.press !== null;
  const hasMenu = handlers.contextMenu !== null;

  useEffect(() => {
    const box = ref.current?.firstElementChild;
    const current = decoration.current;
    if (current && current.box !== box) {
      undecorate(current);
      decoration.current = null;
    }
    if (!(box instanceof HTMLElement)) return;
    decoration.current ??= { box, originals: new Map(), values: new Map() };
    decorate(decoration.current, wanted(decoration.current, hasPress, hasMenu));
  });

  useEffect(
    () => () => {
      if (decoration.current) undecorate(decoration.current);
      decoration.current = null;
    },
    [],
  );

  return (
    <PortalOwnerContext.Provider value={owner}>
      <div ref={ref} style={{ display: 'contents' }} {...listeners}>
        {children}
      </div>
    </PortalOwnerContext.Provider>
  );
}

interface Decoration {
  box: HTMLElement;
  originals: Map<string, string | null>;
  values: Map<string, string>;
}

function original(decoration: Decoration, name: string): string | null {
  const { box, originals, values } = decoration;
  const value = box.getAttribute(name);
  return values.has(name) && value === values.get(name) ? (originals.get(name) ?? null) : value;
}

function wanted(decoration: Decoration, press: boolean, menu: boolean): Map<string, string> {
  const { box } = decoration;
  const result = new Map<string, string>();
  if (press) result.set(PRESS_ATTR, '');
  if (menu) result.set(CONTEXT_MENU_ATTR, '');
  if (box.matches(NATIVE_CONTROLS) && !decoration.values.has(PRESSABLE_ATTR)) return result;
  result.set(PRESSABLE_ATTR, '');
  result.set('tabindex', '0');
  const role = original(decoration, 'role');
  const interactiveRole = role !== null && INTERACTIVE_ROLE_SET.has(role);
  if (!interactiveRole && !box.querySelector(CONTROLS)) result.set('role', 'button');
  return result;
}

function decorate(decoration: Decoration, attributes: Map<string, string>): void {
  const { box, originals, values } = decoration;
  for (const name of [...values.keys()]) {
    if (!attributes.has(name)) restore(decoration, name);
  }
  for (const [name, value] of attributes) {
    const now = box.getAttribute(name);
    if (values.get(name) === value && now === value) continue;
    if (!values.has(name) || now !== values.get(name)) originals.set(name, now);
    box.setAttribute(name, value);
    values.set(name, value);
  }
}

function undecorate(decoration: Decoration): void {
  for (const name of [...decoration.values.keys()]) restore(decoration, name);
}

function restore(decoration: Decoration, name: string): void {
  const { box, originals, values } = decoration;
  if (box.getAttribute(name) === values.get(name)) {
    const value = originals.get(name) ?? null;
    if (value === null) box.removeAttribute(name);
    else box.setAttribute(name, value);
  }
  originals.delete(name);
  values.delete(name);
}
