/**
 * The browser the game was written for, as far as it needs one. Import before any game code.
 *
 * - `dom-gaps` / `patches`: what @pixi/3d hits between @nativescript/canvas and a browser
 *   (from the pixijs-3d port: WebGL 2 overloads, uniform blocks, float colour buffers, ...).
 * - Web Audio from @nativescript/audio-context, gamepads from @nativescript/canvas-gamepad,
 *   WebSocket from @valor/nativescript-websockets on iOS and Android (the desktop runtimes have one).
 * - The game's relative URLs (`assets/...`) resolved against the app folder (`~/assets/...`).
 * - Its fonts, registered from src/fonts for the HUD's PixiJS text and the menu.
 */
import './dom-gaps';
import './patches';
// a global WebSocket, which the Colyseus SDK connects with
import './websocket';
import { AudioContext, OfflineAudioContext } from '@nativescript/audio-context';
import { Canvas } from '@nativescript/canvas';
import { getGamepads } from '@nativescript/canvas-gamepad';
import { FontFace, FontFaceSet } from '@nativescript/font-manager';
import { Helpers } from '@nativescript/canvas/helpers';
import { knownFolders } from '@nativescript/core';
// (a namespace import: only the iOS build of this module has `ios`)
import * as coreFont from '@nativescript/core/ui/styling/font';

const g = globalThis as any;
const win = g.window ?? g;

function define(name: string, value: unknown) {
  g[name] = value;
  if (win !== g) win[name] = value;
}

// ---------------------------------------------------------------------------------- canvas
// A SurfaceView, not a TextureView, behind the game's canvas on Android (set before any
// canvas is made).
Canvas.useSurface = true;

// ---------------------------------------------------------------------------------- audio
define('AudioContext', AudioContext);
define('OfflineAudioContext', OfflineAudioContext);

// ---------------------------------------------------------------------------------- performance
// The game times its loading steps with performance.measure. The Windows runtime has its own
// `performance` (now() only), which the polyfill leaves alone: fill in marks and measures.
{
  const perf = g.performance ?? (g.performance = { now: () => Date.now() });
  if (typeof perf.measure !== 'function' || typeof perf.mark !== 'function') {
    const marks = new Map<string, number>();
    const entries: { name: string; entryType: string; startTime: number; duration: number }[] = [];
    const at = (v: unknown, fallback: number) =>
      typeof v === 'number' ? v : typeof v === 'string' ? (marks.get(v) ?? fallback) : fallback;
    perf.mark ??= (name: string) => {
      const startTime = perf.now();
      marks.set(name, startTime);
      const entry = { name, entryType: 'mark', startTime, duration: 0 };
      entries.push(entry);
      return entry;
    };
    perf.measure = (name: string, start?: unknown, end?: unknown) => {
      const now = perf.now();
      const opts = start && typeof start === 'object' ? (start as { start?: unknown; end?: unknown; duration?: number }) : null;
      const startTime = at(opts ? opts.start : start, 0);
      const endTime = opts?.duration !== undefined ? startTime + opts.duration : at(opts ? opts.end : end, now);
      const entry = { name, entryType: 'measure', startTime, duration: endTime - startTime };
      entries.push(entry);
      if (entries.length > 200) entries.splice(0, entries.length - 200);
      return entry;
    };
    perf.getEntriesByType ??= (type: string) => entries.filter((e) => e.entryType === type);
    perf.getEntriesByName ??= (name: string) => entries.filter((e) => e.name === name);
    perf.clearMarks ??= () => marks.clear();
    perf.clearMeasures ??= () => {};
  }
}

// ---------------------------------------------------------------------------------- gamepads
// (the polyfill's navigator loads the module lazily with require(), which a bundle may not keep)
if (g.navigator) {
  try {
    Object.defineProperty(g.navigator, 'getGamepads', { value: () => getGamepads(), configurable: true, writable: true });
  } catch {
    g.navigator.getGamepads = () => getGamepads();
  }
}

// ---------------------------------------------------------------------------------- URLs
/** `assets/x` and `./assets/x` → `~/assets/x`; anything with a scheme, `/`, `~/` or `data:` stays. */
export function appUrl(url: string): string {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/|~\/)/i.test(url)) return url;
  return `~/${url.replace(/^\.\//, '')}`;
}

/** An app-local URL as a file path (`~/x`, `file://`, an absolute or a Windows drive path), else null. */
function localPath(url: string): string | null {
  if (url.startsWith('~/')) return `${knownFolders.currentApp().path}/${url.slice(2)}`;
  if (url.startsWith('file://')) return decodeURIComponent(url.slice('file://'.length)).replace(/^\/([A-Za-z]:)/, '$1');
  // (Windows: pixi resolves the app's relative URLs against C:/…/app)
  if (/^[A-Za-z]:[\\/]/.test(url)) return url;
  return url.startsWith('/') ? url : null;
}

/**
 * App files are read natively (CanvasModule.readFile, as the polyfill does on Linux) into a
 * Response over the bytes. Through the runtime's fetch, iOS read them via the polyfill's XHR,
 * whose blob and text bodies came back undecodable.
 */
function readLocal(path: string, url: string): Promise<Response> | null {
  Helpers.initialize();
  const module = g.CanvasModule;
  if (typeof module?.readFile !== 'function') return null;
  return new Promise((resolve, reject) => {
    module.readFile(path, (error: unknown, result: { buffer: ArrayBuffer; mime?: string }) => {
      if (error) {
        reject(new TypeError(`Failed to fetch ${url}: ${error}`));
        return;
      }
      const headers = result.mime ? { 'Content-Type': result.mime } : undefined;
      resolve(new Response(result.buffer, { status: 200, headers }));
    });
  });
}

const fetchImpl = g.fetch;
define('fetch', (input: any, init?: RequestInit) => {
  const url = typeof input === 'string' ? appUrl(input) : input;
  const path = typeof url === 'string' ? localPath(url) : null;
  return (path && readLocal(path, url)) || fetchImpl(url, init);
});

const imageProto = g.HTMLImageElement?.prototype;
const srcDescriptor = imageProto && Object.getOwnPropertyDescriptor(imageProto, 'src');
if (srcDescriptor?.set) {
  Object.defineProperty(imageProto, 'src', {
    ...srcDescriptor,
    set(this: unknown, value: unknown) {
      srcDescriptor.set!.call(this, typeof value === 'string' ? appUrl(value) : value);
    },
  });
}

// ---------------------------------------------------------------------------------- fonts
/** The faces upstream loads from Google Fonts (see scripts/sync-assets.mjs). */
const FACES: [family: string, file: string, weight: `${number}`][] = [
  ['Bebas Neue', 'BebasNeue-Regular.ttf', '400'],
  ['Barlow Semi Condensed', 'BarlowSemiCondensed-Medium.ttf', '500'],
  ['Barlow Semi Condensed', 'BarlowSemiCondensed-SemiBold.ttf', '600'],
  ['Barlow Semi Condensed', 'BarlowSemiCondensed-Bold.ttf', '700'],
];

declare const __APPLE__: boolean;

/**
 * iOS: CoreText has to know the files before UIKit (MasonKit's text) can find their families.
 * Core registers app/fonts at startup, but Bebas Neue wasn't among UIFont's families, so each
 * face is registered here too (a second registration of the same face is a harmless error).
 */
if (typeof __APPLE__ !== 'undefined' && __APPLE__) {
  for (const [, file] of FACES) {
    try {
      (coreFont as any).ios?.registerFont(file);
    } catch (e) {
      console.warn(`[fonts] ${file}`, e);
    }
  }
}

/** Resolves once every face is registered (or failed: the text falls back to a system face). */
export const fontsReady: Promise<void> = Promise.all(
  FACES.map(async ([family, file, weight]) => {
    try {
      const face = new FontFace(family, `url(~/fonts/${file})`, { weight });
      await face.load();
      FontFaceSet.instance.add(face);
    } catch (e) {
      console.warn(`[fonts] ${family} ${weight}`, e);
    }
  }),
).then(() => {})

// ---------------------------------------------------------------------------------- window
/** The game sizes itself to the window: here, the game canvas (dp). */
export function setWindowSize(width: number, height: number) {
  for (const t of new Set([g, win])) {
    t.innerWidth = width;
    t.innerHeight = height;
  }
}
