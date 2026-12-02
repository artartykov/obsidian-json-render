import {
  useRef,
  type DOMAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import {
  CLICK_CONTROLS,
  boxOf,
  isControl,
  keyTarget,
  onControl,
  scopeOf,
  usedBy,
} from './press-dom';
import { selectingText } from './selection';

const DRAG_SLOP_PX = 10;

export { CONTROLS, INTERACTIVE_ROLE_SET, PRESSABLE_ATTR } from './press-dom';

const handled = new WeakSet<Event>();

interface Press {
  ref: RefObject<HTMLDivElement | null>;
  listeners: DOMAttributes<HTMLDivElement>;
}

export interface PressOptions {
  owner: string;
  preventDefault: boolean;
}

export function usePress(press: () => void | Promise<void>, options: PressOptions): Press {
  const { owner } = options;
  const ref = useRef<HTMLDivElement>(null);
  const current = useRef({ press, preventDefault: options.preventDefault });
  current.current = { press, preventDefault: options.preventDefault };
  const state = useRef({
    down: null as { x: number; y: number } | null,
    pointerUsed: false,
    keyClick: 0,
    keyClickArmed: false,
    spaceTarget: null as Element | null,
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

  const armKeyClick = () => {
    const id = ++state.keyClick;
    state.keyClickArmed = true;
    (ref.current?.win ?? window).setTimeout(() => {
      if (state.keyClick === id) state.keyClickArmed = false;
    }, 0);
  };

  const scope = (event: Event): Element | null => {
    const wrapper = ref.current;
    return wrapper ? scopeOf(event, wrapper, owner) : null;
  };

  const nested = (event: Event, area: Element): boolean =>
    usedBy(event, area, ref.current, CLICK_CONTROLS);

  const pressTarget = (event: KeyboardEvent, area: Element) =>
    keyTarget(event.nativeEvent, event.key, area, ref.current);

  const dragged = (event: MouseEvent): boolean => {
    const { down } = state;
    if (!down || event.detail === 0) return false;
    return Math.hypot(event.clientX - down.x, event.clientY - down.y) > DRAG_SLOP_PX;
  };

  const listeners: DOMAttributes<HTMLDivElement> = {
    onClickCapture: (event: MouseEvent) => {
      if (!current.current.preventDefault || event.button !== 0 || modified(event)) return;
      const native = event.nativeEvent;
      const area = scope(native);
      if (area && !nested(native, area) && !dragged(event)) event.preventDefault();
    },

    onClick: (event: MouseEvent) => {
      const native = event.nativeEvent;
      const area = scope(native);
      if (!area || handled.has(native) || event.button !== 0) return;
      handled.add(native);
      if (modified(event)) return;
      if (event.detail === 0 && state.keyClickArmed) {
        state.keyClickArmed = false;
        return;
      }
      const box = boxOf(native, ref.current);
      const pointerUsed = state.pointerUsed && event.detail > 0 && !(box && isControl(box));
      const wasDragged = dragged(event);
      state.pointerUsed = false;
      state.down = null;
      if (pointerUsed || wasDragged || nested(native, area)) return;
      if (!onControl(native, area) && selectingText(area)) return;
      fire();
    },

    onKeyDown: (event: KeyboardEvent) => {
      const native = event.nativeEvent;
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const area = scope(native);
      if (!area || handled.has(native)) return;
      const target = pressTarget(event, area);
      if (!target) return;
      handled.add(native);
      const clicks = target.kind === 'native';
      if (!modified(event) && (!clicks || current.current.preventDefault)) event.preventDefault();
      if (event.key === 'Enter' && clicks && !event.defaultPrevented) armKeyClick();
      if (modified(event) || event.repeat) return;
      if (event.key === ' ') {
        state.spaceTarget = target.element;
        return;
      }
      fire();
    },

    onKeyUp: (event: KeyboardEvent) => {
      const native = event.nativeEvent;
      if (event.key !== ' ') return;
      const spaceTarget = state.spaceTarget;
      state.spaceTarget = null;
      const area = scope(native);
      if (!area || handled.has(native)) return;
      const target = pressTarget(event, area);
      if (!target) return;
      handled.add(native);
      if (target.kind === 'native') armKeyClick();
      if (modified(event) || target.element !== spaceTarget) return;
      if (current.current.preventDefault) event.preventDefault();
      fire();
    },

    onPointerDown: (event: PointerEvent) => {
      if (!scope(event.nativeEvent)) return;
      state.down = { x: event.clientX, y: event.clientY };
      state.pointerUsed = event.defaultPrevented;
    },
  };

  return { ref, listeners };
}

function modified(event: KeyboardEvent | MouseEvent): boolean {
  return event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
}
