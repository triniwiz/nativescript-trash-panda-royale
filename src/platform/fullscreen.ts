import { Application, type View } from '@nativescript/core';

declare const __WINDOWS__: boolean;
declare const __LINUX__: boolean;
declare const __XBOX__: boolean;
declare const Microsoft: any;
declare const gtk_widget_get_root: (widget: unknown) => unknown;
declare const gtk_window_fullscreen: (window: unknown) => void;
declare const gtk_window_unfullscreen: (window: unknown) => void;
declare const gtk_window_is_fullscreen: (window: unknown) => number;

/**
 * The Fullscreen API, as a browser has it, for the desktop windows: `document.fullscreenEnabled`,
 * `document.fullscreenElement`, `element.requestFullscreen()`, `document.exitFullscreen()` and
 * `fullscreenchange` on `document`. Windows switches the AppWindow to its full-screen presenter,
 * Linux the GTK window to fullscreen. Phones and tablets are edge to edge already: not enabled.
 */
// (Xbox apps are always full screen, like phones.)
const desktop = (typeof __WINDOWS__ !== 'undefined' && __WINDOWS__ && !(typeof __XBOX__ !== 'undefined' && __XBOX__)) || (typeof __LINUX__ !== 'undefined' && __LINUX__);

let host: View | null = null;
let element: unknown = null;
let last = false;

/**
 * The Windows AppWindow, or the Linux GtkWindow: core's primary window, else the one holding
 * `host`. (Windows: the AppWindow from `panel.XamlRoot`'s island id came back unusable.)
 */
function nativeWindow(): any {
  try {
    const primary = (Application as any).primaryWindow;
    if (__WINDOWS__) {
      const appWindow = primary?.windows?.window?.AppWindow;
      if (appWindow) return appWindow;
      const id = (host as any)?.nativeView?.XamlRoot?.ContentIslandEnvironment?.AppWindowId;
      return id ? Microsoft.UI.Windowing.AppWindow.GetFromWindowId(id) : null;
    }
    if (__LINUX__) {
      const window = primary?.linux?.window;
      if (window) return window;
      const native = (host as any)?.nativeView;
      return native ? gtk_widget_get_root(native) : null;
    }
  } catch (e) {
    console.warn('[fullscreen]', e);
  }
  return null;
}

export function isFullscreen(): boolean {
  const w = nativeWindow();
  if (!w) return false;
  try {
    if (__WINDOWS__) return w.Presenter?.Kind === Microsoft.UI.Windowing.AppWindowPresenterKind.FullScreen;
    if (__LINUX__) return !!gtk_window_is_fullscreen(w);
  } catch {
    /* no window yet */
  }
  return false;
}

function apply(on: boolean) {
  const w = nativeWindow();
  if (!w) throw new TypeError('fullscreen is not available');
  if (__WINDOWS__) {
    const kinds = Microsoft.UI.Windowing.AppWindowPresenterKind;
    w.SetPresenter(on ? kinds.FullScreen : kinds.Overlapped);
  } else if (__LINUX__) {
    if (on) gtk_window_fullscreen(w);
    else gtk_window_unfullscreen(w);
  }
}

/** Raises `fullscreenchange` when the window went in or out (also when the system did it). */
export function checkFullscreen() {
  const now = isFullscreen();
  if (now === last) return;
  last = now;
  const doc = (globalThis as any).document;
  try {
    doc?.dispatchEvent?.(new (globalThis as any).Event('fullscreenchange'));
  } catch {
    /* no listeners */
  }
}

export function setFullscreen(on: boolean) {
  if (!desktop) return;
  apply(on);
  // (the window reports its new state once the system has switched it)
  setTimeout(checkFullscreen, 100);
  setTimeout(checkFullscreen, 500);
}

/** Installs the API on `document` and on `view` (the game canvas, the fullscreen element). */
export function installFullscreen(view: View) {
  host = view;
  element = view;
  const doc = (globalThis as any).document;
  if (!doc) return;
  const request = () => {
    if (!desktop) return Promise.reject(new TypeError('fullscreen is not supported'));
    try {
      setFullscreen(true);
      return Promise.resolve();
    } catch (e) {
      return Promise.reject(e);
    }
  };
  Object.defineProperty(doc, 'fullscreenEnabled', { configurable: true, get: () => desktop });
  Object.defineProperty(doc, 'fullscreenElement', { configurable: true, get: () => (isFullscreen() ? element : null) });
  doc.exitFullscreen = () => {
    try {
      setFullscreen(false);
      return Promise.resolve();
    } catch (e) {
      return Promise.reject(e);
    }
  };
  (view as any).requestFullscreen = request;
  if (doc.documentElement) doc.documentElement.requestFullscreen = request;
  last = isFullscreen();
}
