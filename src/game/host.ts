/**
 * Upstream's src/client/main.ts without the page: boots the PixiJS application on the game's
 * native canvas, loads everything, builds the town, runs the start screen's live preview and
 * joins a round. The menu (src/ui) reads `menu` and calls the functions here, the way
 * upstream's DOM handlers did.
 */
import { Application, Assets } from 'pixi.js';
import { Application as NSApplication, isAndroid, isIOS, Screen } from '@nativescript/core';
import { Canvas as CanvasView, type Canvas } from '@nativescript/canvas';
import { fontsReady, setWindowSize } from '../platform/env';
import { safeAreaInsets, type Insets } from '../platform/safe-area';
import { focusKeyboard } from '../platform/focus';
import { setWindowTitle } from '../platform/window-title';
import { checkFullscreen, installFullscreen, isFullscreen, setFullscreen } from '../platform/fullscreen';
import { loadGroundTextures, loadModels } from '../client/assets.js';
import { loadDecalAtlas } from '../client/gfx/Decals.js';
import { loadBillboardArt } from '../client/gfx/Billboard.js';
import { BTN, ON_XBOX, VirtualPad, type Device, type PadStyle } from '../client/Controls.js';
import { TouchControls } from '../client/TouchControls.js';
import { Game } from '../client/Game.js';
import { loadIcons } from '../client/icons.js';
import { installInstanceIndexUploadFix } from '../client/gfx/instanceIndexUpload.js';
import { MenuStage, type Pin, type StageBox } from '../client/MenuStage.js';
import { sfx } from '../client/Sfx.js';
import { randomName, randomOutfit, sanitizeOutfit } from '../shared/outfit.js';
import { createStore } from './store';

export type Sheet = 'dressing' | 'credits' | null;

export interface MenuState {
  /** The loading screen: 0..1, what it's doing, and whether it's gone (or failed). */
  progress: number;
  loadStatus: string;
  loaded: boolean;
  failed: boolean;
  /** The menu is over the game (false once you're in a round). */
  visible: boolean;
  /** PLAY! can be pressed, and what it says. */
  canPlay: boolean;
  playLabel: string;
  /** A failed join's reason, under PLAY!. */
  status: string;
  joining: boolean;
  /** Your raccoon is in the town, posing (the menu goes see-through). */
  staged: boolean;
  sheet: Sheet;
  look: number;
  name: string;
  placeholder: string;
  device: Device;
  padStyle: PadStyle;
  /** A phone or a tablet: on-screen controls, and no keyboard hints. */
  touch: boolean;
  /** The window can go full screen (desktops), and whether it is. */
  canFullscreen: boolean;
  fullscreen: boolean;
  /** The window (dp), and its safe area: the game is edge to edge, the menu and HUD inside it. */
  width: number;
  height: number;
  insets: Insets;
}

/** localStorage (the polyfill's, backed by app settings), or nothing. */
const load = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const save = (key: string, v: string) => {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* not kept */
  }
};

export const menu = createStore<MenuState>({
  progress: 0,
  loadStatus: 'loading…',
  loaded: false,
  failed: false,
  visible: true,
  canPlay: false,
  playLabel: 'LOADING…',
  status: '',
  joining: false,
  staged: false,
  sheet: null,
  look: sanitizeOutfit(Number(load('ttm:look') ?? NaN), Math.random),
  name: load('ttm:name') ?? '',
  placeholder: randomName(Math.random),
  device: ON_XBOX ? 'pad' : 'keys',
  padStyle: 'xbox',
  width: 0,
  height: 0,
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
  touch: isIOS || isAndroid,
  canFullscreen: false,
  fullscreen: false,
});
save('ttm:look', String(menu.get().look));

/** The menu's #stage, once it's laid out (MenuStage frames the raccoon into it). */
let stageBox: StageBox | null = null;
let stageBoxReady: (box: StageBox) => void;
const stageBoxSet = new Promise<StageBox>((r) => (stageBoxReady = r));

/** The menu laid its stage out (or out again, at a new size: the camera glides there). */
export function setStageBox(box: StageBox | null) {
  if (box && !stageBox) {
    stageBox = box;
    stageBoxReady(box);
  } else {
    stage?.reframe(false);
  }
}

let app: Application | null = null;
let game: Game | null = null;
let stage: MenuStage | null = null;
let canvasView: Canvas | null = null;
/** Phones and tablets: the on-screen controls (null on desktops, which have keys and a mouse). */
let touch: TouchControls | null = null;
/** What the menu pins over the raccoon (your name, DRESS ME UP!, drag to spin), set by the views. */
const pins: Record<'tag' | 'button' | 'hint', Pin | null> = { tag: null, button: null, hint: null };

export function setPin(which: keyof typeof pins, pin: Pin | null) {
  pins[which] = pin;
}

function loadingAt(f: number, what?: string) {
  menu.set({ progress: f, ...(what !== undefined ? { loadStatus: what } : null) });
}

/** Keeps the renderer, the window size and the stage in step with the canvas' layout size. */
function syncSize(): boolean {
  const c = canvasView;
  if (!c || !app) return false;
  // iOS: the canvas overflows the safe area (iosOverflowSafeArea), so its layout size is short of its frame
  const frame = typeof __APPLE__ !== 'undefined' && __APPLE__ ? c.ios?.bounds?.size : null;
  const w = frame?.width || c.clientWidth;
  const h = frame?.height || c.clientHeight;
  const s = menu.get();
  if (!w || !h || (w === s.width && h === s.height)) return false;
  setWindowSize(w, h);
  menu.set({ width: w, height: h });
  app.renderer.resize(w, h);
  applyInsets();
  checkFullscreen();
  stage?.reframe(true);
  return true;
}

declare const __APPLE__: boolean;
declare const NSProcessInfo: any;

/**
 * On iOS and Android, WebGPU where the device has what @pixi/3d needs (`indirect-first-instance`,
 * the check the pixijs-3d port makes), else WebGL: the Android emulator, for one, has no WebGPU.
 * Windows and Linux: WebGL for now (see below). The iOS
 * Simulator always gets WebGPU (Metal): its OpenGL ES is a slow software path. VITE_RENDERER
 * (`webgl` or `webgpu`) overrides it, as upstream's `?renderer=`.
 */
async function rendererPreference(): Promise<'webgl' | 'webgpu'> {
  const forced = import.meta.env?.VITE_RENDERER;
  if (forced === 'webgl' || forced === 'webgpu') return forced;
  if (typeof __APPLE__ !== 'undefined' && __APPLE__) {
    try {
      if (NSProcessInfo.processInfo.environment.objectForKey('SIMULATOR_UDID')) return 'webgpu';
    } catch {
      /* not on the simulator */
    }
  }
  // Windows: @nativescript/canvas 3.0.14's DX12 surface can't attach its swapchain after a
  // resize (SetSwapChain from the wrong thread: nothing draws), fixed in NativeScript/canvas#270.
  // Linux: not tried yet. Both stay on WebGL until a release has it and it's checked.
  if (!isIOS && !isAndroid) return 'webgl';
  try {
    const adapter = await (globalThis as any).navigator?.gpu?.requestAdapter?.();
    if (adapter?.features?.has?.('indirect-first-instance')) return 'webgpu';
    console.info(`[boot] WebGL: ${adapter ? 'the WebGPU adapter lacks indirect-first-instance' : 'no WebGPU adapter'}`);
  } catch (e) {
    console.info('[boot] WebGL: no WebGPU', e);
  }
  return 'webgl';
}

/** Reads the safe area again (it changes with rotation) and hands it to the menu and the HUD. */
function applyInsets() {
  const insets = safeAreaInsets();
  menu.set({ insets });
  game?.devScene().hud.setInsets(insets);
  const { width, height } = menu.get();
  if (touch) {
    touch.layout(width, height, insets);
    game?.devScene().hud.setTouch(true, touch.reserved());
  }
}

/**
 * The game's input (Controls) and PixiJS listen on the canvas with addEventListener. The <canvas>
 * element is DOMiNATIVE's wrapper, whose addEventListener goes through its DOM event system
 * (one dispatcher per type, re-dispatching as DOM events), and the canvas' own pointer and key
 * events never reached the game's listeners. This canvas uses the Canvas class' own methods,
 * which feed its native pointer, key and wheel callbacks directly.
 */
function useCanvasEvents(canvas: Canvas) {
  const proto = CanvasView.prototype as any;
  (canvas as any).addEventListener = proto.addEventListener;
  (canvas as any).removeEventListener = proto.removeEventListener;
}

/** Boot on `canvas` (the game page's, once it's laid out). Runs once. */
export async function boot(canvas: Canvas) {
  if (canvasView) return;
  canvasView = canvas;
  useCanvasEvents(canvas);
  installFullscreen(canvas);
  const doc = (globalThis as any).document;
  menu.set({ canFullscreen: !!doc?.fullscreenEnabled });
  doc?.addEventListener?.('fullscreenchange', () => menu.set({ fullscreen: !!doc.fullscreenElement }));
  try {
    await start(canvas);
  } catch (e: any) {
    console.error('[boot]', e?.stack ?? e);
    menu.set({ failed: true, loadStatus: `failed to start: ${e?.message ?? e}` });
  }
}

/**
 * Xbox: how much memory the console lets this app use. A UWP "App" gets about 1 GB, a "Game"
 * (Dev Home: the app's View details, type) several; at 2x the game needs more than the first.
 */
function xboxMemoryLimitMB(): number {
  if (!ON_XBOX) return Infinity;
  try {
    return Number((globalThis as any).Windows.System.MemoryManager.AppMemoryUsageLimit) / (1024 * 1024);
  } catch {
    return Infinity;
  }
}

async function start(canvas: Canvas) {
  const limitMB = xboxMemoryLimitMB();
  // under the App limit, 1080p (2x) runs out of memory: draw at 1x and let the console scale it
  const scale = limitMB < 2048 ? 1 : Screen.mainScreen.scale;
  if (ON_XBOX) console.info(`[boot] memory limit ${Math.round(limitMB)} MB${limitMB < 2048 ? ' (App type: rendering at 1x; set the type to Game for 2x)' : ''}`);
  const width = canvas.clientWidth || Screen.mainScreen.widthDIPs;
  const height = canvas.clientHeight || Screen.mainScreen.heightDIPs;
  setWindowSize(width, height);
  menu.set({ width, height });

  installInstanceIndexUploadFix();
  // (relative URLs already resolve against the app folder, where src/assets is copied)
  await Assets.init();
  loadingAt(0.03, 'starting the engine…');
  app = new Application();
  await app.init({
    canvas: canvas as any,
    width,
    height,
    resolution: Math.min(scale, 2),
    autoDensity: false,
    antialias: true,
    preference: await rendererPreference(),
    background: 0x9ad7ff,
    // input is read off the canvas (Controls): pixi's pointer events would only hit-test the stage on every move
    eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
  });
  // nothing is drawn while the (opaque) loading screen covers the canvas
  app.stop();
  app.ticker.add(syncSize);
  console.info(`[boot] renderer: ${app.renderer.name} resolution=${app.renderer.resolution} size=${width}x${height}`);

  loadingAt(0.06, 'loading cute things…');
  let models = 0;
  let icons = 0;
  const report = () => loadingAt(0.06 + 0.72 * (models * 0.85 + icons * 0.15));
  await Promise.all([
    loadModels((f) => {
      models = f;
      report();
    }),
    loadIcons((f) => {
      icons = f;
      report();
    }),
    loadGroundTextures(),
    loadDecalAtlas(),
    loadBillboardArt(),
    // the HUD draws its text once, so its faces must be in before the scene is built
    fontsReady,
  ]);

  loadingAt(0.8, 'building the town…');
  await new Promise((r) => setTimeout(r, 16));
  game = new Game(app);
  (globalThis as any).__game = game;
  const controls = game.controls;
  // phones and tablets: an on-screen pad over the HUD, on while you're in a round
  if (isIOS || isAndroid) {
    controls.useTouchPad(new VirtualPad());
    touch = new TouchControls(controls);
    touch.enabled = false;
    app.stage.addChild(touch.root);
    game.devScene().hud.setTouch(true, touch.reserved());
  }
  applyInsets();
  const showDevice = () => menu.set({ device: controls.device, padStyle: controls.padStyle });
  controls.onDeviceChange(showDevice);
  showDevice();

  loadingAt(0.97, 'warming up the shaders…');
  try {
    const warm = await game.prewarm();
    console.info(`shader warm-up: ${warm.ms.toFixed(0)} ms (${warm.parallel} programs compiled in parallel first)`);
  } catch (e) {
    console.warn('[boot] shader warm-up', e);
  }

  // the live preview: your raccoon in the town, behind the see-through menu
  stage = new MenuStage(game, menu.get().look, await stageBoxSet, (x, y) => pins.tag?.(x, y), (x, y) => pins.hint?.(x, y), (x, y) => pins.button?.(x, y));
  (globalThis as any).__menu = stage;
  app.start();
  sfx.unlock();
  menu.set({ staged: true, canPlay: true, playLabel: 'PLAY!' });
  loadingAt(1, '');
  setTimeout(() => menu.set({ loaded: true }), 250);
  // the keys to the canvas, as a page's `window` has them: Enter plays, Esc shuts a sheet
  focusKeyboard(canvas);
  // (by now the canvas is in its window; at boot it may not be yet)
  setWindowTitle(canvas, 'Trash Panda Royale');

  // on a pad: A (or Start) plays, X opens and shuts the wardrobe, View the credits, B shuts
  // either, Y picks a surprise outfit
  controls.onPadButton = (b) => {
    const s = menu.get();
    if (!s.visible || s.joining) return;
    if (b === BTN.A || b === BTN.Menu) void play();
    else if (b === BTN.X) setSheet(s.sheet === 'dressing' ? null : 'dressing');
    else if (b === BTN.View) setSheet(s.sheet === 'credits' ? null : 'credits');
    else if (b === BTN.B) setSheet(null);
    else if (b === BTN.Y) setLook(randomOutfit(Math.random), true);
  };
  // Enter plays, Esc shuts a sheet
  addEventListener('keydown', (e: KeyboardEvent) => {
    // F11 toggles full screen; Esc leaves it, as in a browser (a pointer lock lets go first)
    if (e.code === 'F11') toggleFullscreen();
    else if (e.code === 'Escape' && isFullscreen() && !(globalThis as any).document?.pointerLockElement) setFullscreen(false);
    const s = menu.get();
    if (!s.visible) return;
    if (e.code === 'Enter') void play();
    else if (e.code === 'Escape') setSheet(null);
  });
}

// ------------------------------------------------------------------------------ menu actions

export function setName(name: string) {
  menu.set({ name });
}

/** The dice: a new name to take, and a little hop. */
export function rollName() {
  menu.set({ name: randomName(Math.random) });
  stage?.setLook(menu.get().look, true);
}

/** Wear `look` (the wardrobe, or a surprise outfit). */
export function setLook(look: number, surprise = false) {
  menu.set({ look });
  save('ttm:look', String(look));
  stage?.setLook(look, surprise);
}

/** Try a look on without keeping it; null: back to the outfit. */
export function previewLook(look: number | null) {
  stage?.preview(look);
}

/** Slide the wardrobe or the credits in (one at a time), or both out. */
export function setSheet(open: Sheet) {
  const was = menu.get().sheet;
  if (open === was) return;
  if (was === 'dressing') stage?.dressing(false);
  menu.set({ sheet: open });
  if (open === 'dressing') stage?.dressing(true);
}

export async function play() {
  const s = menu.get();
  if (!s.canPlay || !game) return;
  menu.set({ canPlay: false, playLabel: 'JOINING…', status: '', joining: true, sheet: null });
  sfx.unlock();
  // an empty box takes the suggested name: the one you see is the one you get
  const name = s.name.trim() || s.placeholder;
  menu.set({ name });
  save('ttm:name', name);
  stage?.jump();
  try {
    await Promise.all([game.connect(name, s.look), new Promise((r) => setTimeout(r, 450))]);
    stage?.dispose();
    stage = null;
    (globalThis as any).__menu = undefined;
    game.start();
    menu.set({ visible: false, joining: false });
    // the game draws its own crosshair (upstream: `body > canvas { cursor: none }`)
    (canvasView as any).style.cursor = 'none';
    if (touch) {
      touch.enabled = true;
      // (its buttons say what they do: the full list of buttons would only cover a small screen)
      game.devScene().hud.showHelp = false;
    }
    // the keys go to the game from now on (Windows and Linux hand them to the focused view);
    // after the menu's gone, which had them
    setTimeout(() => focusKeyboard(canvasView), 50);
  } catch (e: any) {
    console.error(e);
    menu.set({ joining: false, status: `could not join: ${e?.message ?? e}`, canPlay: true, playLabel: 'TRY AGAIN' });
  }
}

/** Full screen, or back to a window (desktops). */
export function toggleFullscreen() {
  if (!menu.get().canFullscreen) return;
  try {
    setFullscreen(!isFullscreen());
  } catch (e) {
    console.warn('[fullscreen]', e);
  }
}

/** The app went to the background or lost focus: nothing stays held down. */
export function releaseInput() {
  game?.controls.releaseAll();
  if (touch?.enabled) {
    // (lets go of the sticks and buttons drawn pressed too)
    touch.enabled = false;
    touch.enabled = true;
  }
}

// backgrounded (a phone call, another app): nothing stays held down
NSApplication.on(NSApplication.suspendEvent, releaseInput);
