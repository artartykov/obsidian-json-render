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
  forwardsToControl,
  isControl,
  keyTarget,
  onControl,
  opensPopup,
  scopeOf,
  usedBy,
} from './press-dom';
import { selectingText } from './selection';

const KEY_CLICK_MS = 500;
const DRAG_SLOP_PX = 10;

export { CONTROLS, INTERACTIVE_ROLE_SET, PRESSABLE_ATTR } from './press-dom';

const handled = new WeakSet<Event>();

interface Press {
  ref: RefObject<HTMLDivElement | null>;
  listeners: DOMAttributes<HTMLDivElement>;
}

export interface PressOptions {
  owner: string;
  leaf: boolean;
  preventDefault: boolean;
}

export function usePress(press: () => void | Promise<void>, options: PressOptions): Press {
  const { owner, leaf } = options;
  const ref = useRef<HTMLDivElement>(null);
  const current = useRef({ press, preventDefault: options.preventDefault });
  current.current = { press, preventDefault: options.preventDefault };
  const state = useRef({
    down: null as { x: number; y: number } | null,
    keyClickUntil: 0,
    spaceTarget: null as Element | null,
    spacePressed: false,
    pointerPressed: false,
    pointerUsed: false,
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

  const scope = (event: Event): Element | null => {
    const wrapper = ref.current;
    return wrapper ? scopeOf(event, wrapper, owner) : null;
  };

  const ownControl = (event: Event): boolean => {
    const box = boxOf(event, ref.current);
    return leaf || (box !== null && isControl(box));
  };

  const pressTarget = (event: KeyboardEvent, area: Element) =>
    keyTarget(event.nativeEvent, event.key, area, ref.current, leaf);

  const nested = (event: Event, area: Element): boolean =>
    leaf ? forwardsToControl(event, area) : usedBy(event, area, ref.current, CLICK_CONTROLS);

  const dragged = (event: MouseEvent): boolean => {
    const { down } = state;
    if (!down || event.detail === 0) return false;
    return Math.hypot(event.clientX - down.x, event.clientY - down.y) > DRAG_SLOP_PX;
  };

  const listeners: DOMAttributes<HTMLDivElement> = {
    onClickCapture: (event: MouseEvent) => {
      if (!current.current.preventDefault || event.button !== 0) return;
      const native = event.nativeEvent;
      const area = scope(native);
      if (area && !nested(native, area) && !dragged(event)) event.preventDefault();
    },

    onClick: (event: MouseEvent) => {
      const native = event.nativeEvent;
      const area = scope(native);
      if (!area || handled.has(native) || event.button !== 0) return;
      handled.add(native);
      if (event.detail === 0 && performance.now() < state.keyClickUntil) {
        state.keyClickUntil = 0;
        return;
      }
      if (state.pointerPressed && event.detail > 0) {
        state.pointerPressed = false;
        return;
      }
      const own = ownControl(native);
      const pointerUsed = state.pointerUsed && event.detail > 0 && !own;
      state.pointerUsed = false;
      const wasDragged = dragged(event);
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
      if (modified(event) || event.repeat) {
        if (target.kind === 'native') state.keyClickUntil = performance.now() + KEY_CLICK_MS;
        else if (event.repeat) event.preventDefault();
        return;
      }
      const taken = event.defaultPrevented;
      if (target.kind === 'plain' || current.current.preventDefault) event.preventDefault();
      const clickFollows = target.kind === 'native' && !event.defaultPrevented;
      if (event.key === ' ') {
        state.spacePressed = target.kind === 'native' && taken;
        state.spaceTarget = state.spacePressed ? null : target.element;
        if (!state.spacePressed) return;
      }
      if (clickFollows) state.keyClickUntil = performance.now() + KEY_CLICK_MS;
      fire();
    },

    onKeyUp: (event: KeyboardEvent) => {
      const native = event.nativeEvent;
      if (event.key !== ' ') return;
      const spaceTarget = state.spaceTarget;
      state.spaceTarget = null;
      if (modified(event)) {
        state.keyClickUntil = performance.now() + KEY_CLICK_MS;
        return;
      }
      if (state.spacePressed) {
        state.spacePressed = false;
        return;
      }
      const area = scope(native);
      if (!area || handled.has(native)) return;
      const target = pressTarget(event, area);
      if (!target || target.element !== spaceTarget) return;
      handled.add(native);
      if (current.current.preventDefault) event.preventDefault();
      else if (target.kind === 'native') state.keyClickUntil = performance.now() + KEY_CLICK_MS;
      fire();
    },

    onPointerDown: (event: PointerEvent) => {
      const native = event.nativeEvent;
      if (!scope(native)) return;
      state.down = { x: event.clientX, y: event.clientY };
      state.pointerUsed = event.defaultPrevented;
      state.pointerPressed = false;
      if (
        ownControl(native) &&
        opensPopup(native) &&
        event.defaultPrevented &&
        event.button === 0
      ) {
        state.pointerPressed = true;
        fire();
      }
    },
  };

  return { ref, listeners };
}

function modified(event: KeyboardEvent): boolean {
  return event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
}
