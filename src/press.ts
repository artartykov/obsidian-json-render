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
const OTHER_KEY_MS = 1000;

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
    keyClick: 0,
    keyClickArmed: false,
    otherKey: 0,
    otherKeyDown: false,
    spaceTarget: null as Element | null,
    spacePressed: false,
    pointerPressed: false,
    pointerUsed: false,
    selfPrevented: null as Event | null,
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
    window.setTimeout(() => {
      if (state.keyClick === id) state.keyClickArmed = false;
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
      if (!leaf || !current.current.preventDefault || event.button !== 0) return;
      const native = event.nativeEvent;
      const area = scope(native);
      if (!area || nested(native, area) || event.defaultPrevented) return;
      event.preventDefault();
      state.selfPrevented = native;
    },

    onKeyDownCapture: (event: KeyboardEvent) => {
      if (!generatesClicks(event) || !scope(event.nativeEvent)) return;
      const id = ++state.otherKey;
      state.otherKeyDown = true;
      window.setTimeout(() => {
        if (state.otherKey === id) state.otherKeyDown = false;
      }, OTHER_KEY_MS);
    },

    onKeyUpCapture: (event: KeyboardEvent) => {
      if (!generatesClicks(event) || !state.otherKeyDown) return;
      const id = state.otherKey;
      window.setTimeout(() => {
        if (state.otherKey === id) state.otherKeyDown = false;
      }, 0);
    },

    onClick: (event: MouseEvent) => {
      const native = event.nativeEvent;
      const area = scope(native);
      if (!area || handled.has(native) || event.button !== 0) return;
      handled.add(native);
      if (event.detail === 0 && (state.keyClickArmed || state.otherKeyDown)) {
        state.keyClickArmed = false;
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
      if (event.key === 'Enter' && clicks && !event.defaultPrevented) armKeyClick();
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
      if (target.kind === 'native') armKeyClick();
      if (spacePressed || modified(event) || target.element !== spaceTarget) return;
      if (current.current.preventDefault) event.preventDefault();
      fire();
    },

    onPointerDown: (event: PointerEvent) => {
      const native = event.nativeEvent;
      const area = scope(native);
      if (!area) return;
      state.down = { x: event.clientX, y: event.clientY };
      const taken = event.defaultPrevented && state.selfPrevented !== native;
      state.selfPrevented = null;
      state.pointerUsed = taken;
      state.pointerPressed = false;
      if (ownControl(native) && opensPopup(native, area) && taken && event.button === 0) {
        state.pointerPressed = true;
        fire();
      }
    },
  };

  return { ref, listeners };
}

function generatesClicks(event: KeyboardEvent): boolean {
  return !['Enter', ' ', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(event.key);
}

function modified(event: KeyboardEvent): boolean {
  return event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
}
