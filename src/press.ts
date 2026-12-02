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
    keyClick: null as Element | null,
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

  const armKeyClick = (element: Element) => {
    state.keyClick = element;
    window.setTimeout(() => {
      if (state.keyClick === element) state.keyClick = null;
    }, 0);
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

    onPointerDownCapture: (event: PointerEvent) => {
      if (!current.current.preventDefault || event.button !== 0) return;
      const native = event.nativeEvent;
      const area = scope(native);
      if (area && !nested(native, area)) event.preventDefault();
    },

    onClick: (event: MouseEvent) => {
      const native = event.nativeEvent;
      const area = scope(native);
      if (!area || handled.has(native) || event.button !== 0) return;
      handled.add(native);
      if (event.detail === 0 && state.keyClick) {
        state.keyClick = null;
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
      const taken = event.defaultPrevented;
      const clicks = target.kind === 'native';
      if (!modified(event) && (!clicks || current.current.preventDefault)) event.preventDefault();
      if (event.key === 'Enter' && clicks && !event.defaultPrevented) armKeyClick(target.element);
      if (modified(event) || event.repeat) return;
      if (event.key === ' ') {
        state.spacePressed = clicks && taken;
        state.spaceTarget = state.spacePressed ? null : target.element;
        if (!state.spacePressed) return;
      }
      fire();
    },

    onKeyUp: (event: KeyboardEvent) => {
      const native = event.nativeEvent;
      if (event.key !== ' ') return;
      const spaceTarget = state.spaceTarget;
      const spacePressed = state.spacePressed;
      state.spaceTarget = null;
      state.spacePressed = false;
      const area = scope(native);
      if (!area || handled.has(native)) return;
      const target = pressTarget(event, area);
      if (!target) return;
      handled.add(native);
      if (target.kind === 'native') armKeyClick(target.element);
      if (spacePressed || modified(event) || target.element !== spaceTarget) return;
      if (current.current.preventDefault) event.preventDefault();
      fire();
    },

    onPointerDown: (event: PointerEvent) => {
      const native = event.nativeEvent;
      const area = scope(native);
      if (!area) return;
      state.down = { x: event.clientX, y: event.clientY };
      state.pointerUsed = event.defaultPrevented;
      state.pointerPressed = false;
      if (
        ownControl(native) &&
        opensPopup(native, area) &&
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
