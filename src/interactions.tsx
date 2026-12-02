import type { EventHandle } from '@json-render/react';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { CONTROLS, INTERACTIVE_ROLE_SET, PRESSABLE_ATTR, usePress } from './press';
import { PRESS_ATTR, PortalOwnerContext } from './shadcn/portal';

const NATIVE_TAGS = 'button, a[href], input, textarea, select, summary';

interface Context {
  on: (event: string) => EventHandle;
}

type ComponentFn = (context: Context) => ReactNode;

export function withInteractions<T extends object>(components: T, withEvents: Set<string>): T {
  const entries = Object.entries(components as unknown as Record<string, ComponentFn>);
  return Object.fromEntries(
    entries.map(([name, component]) => [
      name,
      withEvents.has(name) ? component : interactive(component),
    ]),
  ) as T;
}

function interactive(component: ComponentFn): ComponentFn {
  return (context) => {
    const binding = context.on('press');
    const rendered = component(context);
    if (!binding.bound) return rendered;
    return (
      <InteractionTarget press={binding.emit} preventDefault={binding.shouldPreventDefault}>
        {rendered}
      </InteractionTarget>
    );
  };
}

function InteractionTarget({
  press,
  preventDefault,
  children,
}: {
  press: () => void | Promise<void>;
  preventDefault: boolean;
  children: ReactNode;
}): ReactNode {
  const owner = useId();
  const { ref, listeners } = usePress(press, { owner, preventDefault });
  const decoration = useRef<Decoration | null>(null);
  const [portalOnly, setPortalOnly] = useState(false);
  const portalOwner = useMemo(() => ({ id: owner, pressable: portalOnly }), [owner, portalOnly]);

  const refresh = useRef(() => {
    const box = ref.current?.firstElementChild;
    setPortalOnly(ref.current !== null && !box);
    const current = decoration.current;
    if (current && current.box !== box) {
      undecorate(current);
      decoration.current = null;
    }
    if (!box?.instanceOf(HTMLElement)) return;
    decoration.current ??= { box, originals: new Map(), values: new Map() };
    decorate(decoration.current, wanted(decoration.current));
  }).current;

  useEffect(refresh);

  useEffect(() => {
    const wrapper = ref.current;
    let frame = 0;
    const schedule = () => {
      if (frame || !wrapper) return;
      frame = wrapper.win.requestAnimationFrame(() => {
        frame = 0;
        refresh();
      });
    };
    const observer = wrapper ? new MutationObserver(schedule) : null;
    if (wrapper)
      observer?.observe(wrapper, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: [
          PRESSABLE_ATTR,
          'tabindex',
          'role',
          'disabled',
          'contenteditable',
          'href',
        ],
      });
    return () => {
      if (frame) wrapper?.win.cancelAnimationFrame(frame);
      observer?.disconnect();
      if (decoration.current) undecorate(decoration.current);
      decoration.current = null;
    };
  }, [ref, refresh]);

  return (
    <PortalOwnerContext.Provider value={portalOwner}>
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

function wanted(decoration: Decoration): Map<string, string> {
  const { box } = decoration;
  const result = new Map<string, string>();
  result.set(PRESS_ATTR, '');
  const tabindex = original(decoration, 'tabindex');
  const native = box.matches(NATIVE_TAGS) || (tabindex !== null && tabindex !== '-1');
  if (native) return result;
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
