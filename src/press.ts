import {
  useRef,
  type DOMAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { CLICK_CONTROLS, isPressTarget, onControl, usedBy } from './press-dom';
import { selectingText } from './selection';

const DRAG_SLOP_PX = 10;

export { CONTROLS, PRESSABLE_ATTR } from './press-dom';

const handled = new WeakSet<Event>();

interface Press {
  ref: RefObject<HTMLDivElement | null>;
  listeners: DOMAttributes<HTMLDivElement>;
}

export interface PressOptions {
  preventDefault: boolean;
}

export function usePress(press: () => void | Promise<void>, options: PressOptions): Press {
  const ref = useRef<HTMLDivElement>(null);
  const current = useRef({ press, preventDefault: options.preventDefault });
  current.current = { press, preventDefault: options.preventDefault };
  const state = useRef({
    down: null as { x: number; y: number } | null,
    pointerUsed: false,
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

  const scope = (event: Event): HTMLDivElement | null => {
    const wrapper = ref.current;
    return wrapper && event.composedPath().includes(wrapper) ? wrapper : null;
  };

  const nested = (event: Event, area: HTMLDivElement): boolean =>
    usedBy(event, area, CLICK_CONTROLS);

  const keyTarget = (event: KeyboardEvent): Element | null => {
    const target = event.nativeEvent.composedPath()[0];
    return isPressTarget(target) ? target : null;
  };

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
      const pointerUsed = state.pointerUsed && event.detail > 0;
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
      if (!scope(native) || handled.has(native)) return;
      const target = keyTarget(event);
      if (!target) return;
      handled.add(native);
      if (modified(event)) return;
      event.preventDefault();
      if (event.repeat) return;
      if (event.key === ' ') {
        state.spaceTarget = target;
        return;
      }
      fire();
    },

    onKeyUp: (event: KeyboardEvent) => {
      const native = event.nativeEvent;
      if (event.key !== ' ') return;
      const spaceTarget = state.spaceTarget;
      state.spaceTarget = null;
      if (!scope(native) || handled.has(native)) return;
      const target = keyTarget(event);
      if (!target) return;
      handled.add(native);
      if (modified(event) || target !== spaceTarget) return;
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
