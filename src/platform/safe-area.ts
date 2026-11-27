import { Application, Screen, Utils } from '@nativescript/core';

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const NONE: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

declare const __APPLE__: boolean;
declare const __ANDROID__: boolean;
declare const android: any;

/**
 * The window's safe area (dp): what the status bar, the notch or the Dynamic Island, the home
 * indicator and Android's system bars (and cutout) cover. The game draws edge to edge under
 * them; the menu and the HUD keep inside. Windows and Linux windows have none.
 */
export function safeAreaInsets(): Insets {
  try {
    if (typeof __APPLE__ !== 'undefined' && __APPLE__) {
      const window = (Utils as any).ios?.getWindow?.();
      const i = window?.safeAreaInsets;
      if (i) return { top: i.top, right: i.right, bottom: i.bottom, left: i.left };
    }
    if (typeof __ANDROID__ !== 'undefined' && __ANDROID__) {
      const activity = Application.android.foregroundActivity ?? Application.android.startActivity;
      const insets = activity?.getWindow()?.getDecorView()?.getRootWindowInsets();
      if (!insets) return NONE;
      const k = 1 / Screen.mainScreen.scale;
      if (android.os.Build.VERSION.SDK_INT >= 30) {
        const T = android.view.WindowInsets.Type;
        const i = insets.getInsets(T.systemBars() | T.displayCutout());
        return { top: i.top * k, right: i.right * k, bottom: i.bottom * k, left: i.left * k };
      }
      return {
        top: insets.getSystemWindowInsetTop() * k,
        right: insets.getSystemWindowInsetRight() * k,
        bottom: insets.getSystemWindowInsetBottom() * k,
        left: insets.getSystemWindowInsetLeft() * k,
      };
    }
  } catch (e) {
    console.warn('[safe-area]', e);
  }
  return NONE;
}
