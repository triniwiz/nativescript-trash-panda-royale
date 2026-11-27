import type { View } from '@nativescript/core';

declare const __WINDOWS__: boolean;
declare const __LINUX__: boolean;
declare const Microsoft: any;
declare const gtk_widget_grab_focus: (widget: unknown) => void;

/**
 * Hands the keyboard to `view` (the game canvas). The game reads its keys off the canvas, which
 * on Windows and Linux only gets them while it has keyboard focus (a click gives it focus), where
 * a web page's `window` gets every key. So after PLAY, keys went to the menu button that had just
 * gone, and WASD did nothing until the game was clicked. Same calls as the canvas' own press
 * handler: `Focus` on the XAML SwapChainPanel, `gtk_widget_grab_focus` on the GTK widget.
 */
export function focusKeyboard(view: View | null | undefined) {
  const native = (view as any)?.nativeView;
  if (!native) return;
  try {
    if (typeof __WINDOWS__ !== 'undefined' && __WINDOWS__) native.Focus(Microsoft.UI.Xaml.FocusState.Programmatic);
    else if (typeof __LINUX__ !== 'undefined' && __LINUX__) gtk_widget_grab_focus(native);
  } catch (e) {
    console.warn('[focus]', e);
  }
}
