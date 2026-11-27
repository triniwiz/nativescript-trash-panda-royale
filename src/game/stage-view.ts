import type { TouchGestureEventData, View } from '@nativescript/core';
import type { StageBox } from '../client/MenuStage.js';

const ACTIONS: Record<string, string> = { down: 'pointerdown', move: 'pointermove', up: 'pointerup', cancel: 'pointercancel' };

/**
 * Upstream's #stage element, from a view of the menu: its place on screen (relative to
 * `root`, the window-filling view the canvas fills too), and its `touch` gestures raised as
 * pointer events (`clientX` in the view's own dp: a drag only needs the travel).
 */
export function stageFromView(view: View, root: View, onDragging?: (on: boolean) => void): StageBox {
  const listeners = new Map<string, Set<(e: any) => void>>();
  const onTouch = (args: TouchGestureEventData) => {
    const type = ACTIONS[args.action];
    const set = type && listeners.get(type);
    if (!set) return;
    const e = { type, clientX: args.getX(), clientY: args.getY() };
    for (const fn of [...set]) fn(e);
  };
  view.on('touch', onTouch as (args: any) => void);

  return {
    getBoundingClientRect() {
      const at = view.getLocationRelativeTo(root) ?? { x: 0, y: 0 };
      const size = view.getActualSize();
      return { left: at.x, top: at.y, width: size.width, height: size.height };
    },
    addEventListener(type, fn) {
      let set = listeners.get(type);
      if (!set) listeners.set(type, (set = new Set()));
      set.add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dragging: onDragging,
  };
}
