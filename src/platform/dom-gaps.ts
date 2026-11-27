/** Browser APIs the examples need that @nativescript/canvas-polyfill lacks or gets wrong. */
import '@nativescript/canvas-polyfill';
import { File, knownFolders, path } from '@nativescript/core';
import { CanvasTextMetrics } from 'pixi.js';

const g = globalThis as any;

/** The polyfill's Blob copies a view's whole buffer, so glTF's embedded images decoded the .glb header. */
function blobViews(): void {
  const Base = g.Blob;

  if (!Base || Base.__pixi3dViews) return;

  const exact = (part: unknown) =>
    ArrayBuffer.isView(part) ? new Uint8Array(part.buffer, part.byteOffset, part.byteLength).slice() : part;

  class Blob extends Base {
    constructor(parts?: unknown[], options?: BlobPropertyBag) {
      super(Array.isArray(parts) ? parts.map(exact) : parts, options);
    }
  }
  (Blob as any).__pixi3dViews = true;
  g.Blob = g.window.Blob = Blob;
}

/** Android: the polyfill's EventTarget calls the old runtime's WeakRef#get, so addEventListener did nothing. */
function eventTargetEmitter(): void {
  const proto = g.HTMLElement && Object.getPrototypeOf(g.HTMLElement.prototype);

  for (let p = proto; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
    if (Object.hasOwn(p, '_getEmitter')) {
      if (p.__pixi3dEmitter) return;
      p._getEmitter = function (this: any) {
        const ref = this._emitter;

        return ref?.deref?.() ?? ref?.get?.() ?? null;
      };
      p.__pixi3dEmitter = true;

      return;
    }
  }
}

/** <video>: PixiJS passes the URL as a <source> child and reads videoWidth/videoHeight; the polyfill had neither. */
function videoElement(): void {
  const proto = g.HTMLVideoElement?.prototype;

  if (!proto || proto.__pixi3dVideo) return;

  const appendChild = proto.appendChild;

  proto.appendChild = function (this: any, child: any) {
    const tag = String(child?.tagName ?? child?.nodeName ?? '').toUpperCase();
    const src = child?.src ?? child?.getAttribute?.('src');

    if (tag === 'SOURCE' && src && !this.src) this.src = src;

    return appendChild ? appendChild.call(this, child) : child;
  };
  for (const [name, field] of [
    ['videoWidth', '_videoWidth'],
    ['videoHeight', '_videoHeight'],
  ] as const) {
    if (!(name in proto)) {
      Object.defineProperty(proto, name, {
        get(this: any) {
          return this._video?.[name] ?? this._video?.[field] ?? 0;
        },
        configurable: true,
      });
    }
  }
  proto.__pixi3dVideo = true;
}

const DATA_URL = /^data:([^,]*?)(;base64)?,(.*)$/s;

/** The polyfill only reads base64 raster data: URLs; percent-encoded SVG goes via a temp file, others to base64. */
function imageDataUrls(): void {
  const proto = g.HTMLImageElement?.prototype;
  const descriptor = proto && Object.getOwnPropertyDescriptor(proto, 'src');

  if (!descriptor?.set || proto.__pixi3dDataUrls) return;

  let count = 0;

  Object.defineProperty(proto, 'src', {
    ...descriptor,
    set(this: any, value: unknown) {
      const match = typeof value === 'string' ? DATA_URL.exec(value) : null;

      if (match) {
        const [, type, base64, body] = match;

        if (/svg/i.test(type)) {
          const markup = base64 ? atob(body) : decodeURIComponent(body);
          const file = path.join(knownFolders.temp().path, `pixi3d-image-${Date.now()}-${count++}.svg`);

          File.fromPath(file).writeTextSync(markup);
          value = file;
        } else if (!base64) {
          const bytes = new TextEncoder().encode(decodeURIComponent(body));
          let binary = '';

          for (const byte of bytes) binary += String.fromCharCode(byte);
          value = `data:${type};base64,${btoa(binary)}`;
        }
      }
      descriptor.set!.call(this, value);
    },
  });

  const decode = proto.decode;

  if (typeof decode === 'function') {
    proto.decode = function (this: any) {
      return decode.call(this).catch((reason: unknown) => {
        throw reason ?? new Error(`The image at ${String(this.src).slice(0, 80)} could not be decoded.`);
      });
    };
  }
  proto.__pixi3dDataUrls = true;
}

class DOMRectShim {
  constructor(
    public x = 0,
    public y = 0,
    public width = 0,
    public height = 0,
  ) {}

  get left(): number {
    return Math.min(this.x, this.x + this.width);
  }

  get top(): number {
    return Math.min(this.y, this.y + this.height);
  }

  get right(): number {
    return Math.max(this.x, this.x + this.width);
  }

  get bottom(): number {
    return Math.max(this.y, this.y + this.height);
  }

  static fromRect(rect: { x?: number; y?: number; width?: number; height?: number } = {}): DOMRectShim {
    return new DOMRectShim(rect.x, rect.y, rect.width, rect.height);
  }

  toJSON() {
    const { x, y, width, height, left, top, right, bottom } = this;

    return { x, y, width, height, left, top, right, bottom };
  }
}

function instanceofOnly(names: string[]): void {
  for (const name of names) {
    if (typeof g[name] === 'function') continue;
    g[name] = g.window[name] = class {};
  }
}

brokenSegmenter();
blobViews();
eventTargetEmitter();
videoElement();
imageDataUrls();
g.DOMRect ??= g.window.DOMRect = DOMRectShim;
g.DOMRectReadOnly ??= g.window.DOMRectReadOnly = DOMRectShim;
instanceofOnly(['HTMLInputElement', 'HTMLTextAreaElement', 'HTMLSelectElement']);

/** Linux: Intl.Segmenter ships without ICU data and segment() crashes V8, so hide it and PixiJS falls back. */
function brokenSegmenter(): void {
  const I = Intl as any;

  if (typeof I.Segmenter !== 'function') return;
  try {
    if (I.Segmenter.supportedLocalesOf(['en']).length > 0) return;
  } catch {
    // A throwing probe means it isn't usable either.
  }
  delete I.Segmenter;
  // PixiJS picked its splitter when it loaded; give it the plain one.
  (CanvasTextMetrics as any).graphemeSegmenter = (text: string) => [...text];
}
