import { useCallback } from 'react';
import type { Canvas } from '@nativescript/canvas';
import { boot } from '../game/host';
import { setWindowTitle } from '../platform/window-title';
import { Menu } from './Menu';

/**
 * The whole app: the game's canvas filling the window, and the menu over it (upstream's page:
 * `body > canvas` and `#menu`). The menu's pieces are siblings of the canvas, not a layer over
 * it, so wherever there's no menu, drags reach the canvas (the raccoon turns).
 */
export function GameScreen() {
  const onLoaded = useCallback(({ object }: { object: Canvas }) => {
    void boot(object);
  }, []);

  return (
    // edge to edge: the town fills the screen under the status bar, the notch and the home
    // indicator (iOS) and the system bars (Android); the menu and the HUD keep to the safe area
    <div
      className="relative h-full w-full overflow-hidden bg-[#9ad7ff]"
      iosOverflowSafeArea={true}
      androidOverflowEdge="ignore"
      onLoaded={({ object }) => {
        // the window's title, as soon as this is in it (core can't read it from the config yet)
        setWindowTitle(object, 'Trash Panda Royale');
        setTimeout(() => setWindowTitle(object, 'Trash Panda Royale'), 0);
        const page = (object as any).page;
        if (page) {
          page.actionBarHidden = true;
          page.iosOverflowSafeArea = true;
          page.androidOverflowEdge = 'ignore';
        }
      }}
    >
      <canvas className="absolute inset-0" style={{ width: '100%', height: '100%' }} iosOverflowSafeArea={true} onLoaded={onLoaded} />
      <Menu />
    </div>
  );
}
