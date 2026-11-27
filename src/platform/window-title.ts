import type { View } from '@nativescript/core';

declare const __LINUX__: boolean;
declare const gtk_widget_get_root: (widget: unknown) => unknown;
declare const gtk_window_set_title: (window: unknown, title: string) => void;

/**
 * Linux: titles the window holding `view`. Core would take `linux.window.title` from
 * nativescript.config.ts, but it reads it with `require('~/package.json')`, which an ES module
 * bundle (Vite) doesn't have, so the window came up titled "NativeScript". (Windows takes its
 * title from App_Resources/Windows/app.csproj.)
 */
export function setWindowTitle(view: View | null | undefined, title: string) {
  if (typeof __LINUX__ === 'undefined' || !__LINUX__) return;
  const widget = (view as any)?.nativeView;
  if (!widget) return;
  try {
    const root = gtk_widget_get_root(widget);
    if (root) gtk_window_set_title(root, title);
  } catch (e) {
    console.warn('[window-title]', e);
  }
}
