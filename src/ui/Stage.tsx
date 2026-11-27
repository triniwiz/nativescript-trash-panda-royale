import { useRef } from 'react';
import type { View } from '@nativescript/core';
import { setStageBox } from '../game/host';
import { stageFromView } from '../game/stage-view';

/**
 * Upstream's #stage: where your raccoon poses, framed by MenuStage, and where a drag turns it
 * round. It takes the touches itself (as on the web, where the menu sits over the canvas).
 */
export function Stage({ className, style, onDragging }: { className: string; style?: Record<string, unknown>; onDragging?: (on: boolean) => void }) {
  const made = useRef(false);
  return (
    <div
      className={className}
      style={style as any}
      onLoaded={({ object }) => {
        if (made.current) return;
        made.current = true;
        setStageBox(stageFromView(object, object.parent as View, (on) => onDragging?.(on)));
      }}
      // (laid out again: the wardrobe opened or closed, the window resized; the camera glides there)
      onLayoutChanged={() => made.current && setStageBox(null)}
    />
  );
}
