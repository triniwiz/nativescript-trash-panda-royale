import { Svg } from '@nativescript/canvas-svg';

/**
 * SVG markup drawn at its own size (its width and height attributes) by @nativescript/canvas-svg,
 * on a canvas, where a browser would load it into an <img>. (Through the polyfill's Image a
 * blob: URL didn't decode on Windows, and a data: URL came back 0×0 on iOS.)
 */
export async function rasterizeSvg(markup: string): Promise<HTMLCanvasElement> {
  const svg = await Svg.fromSrc(markup);
  const width = Math.ceil(svg?.width ?? 0);
  const height = Math.ceil(svg?.height ?? 0);
  const data = svg?.data;
  if (!data || !(width > 0 && height > 0)) throw new Error('the SVG could not be drawn');

  // canvas-svg hands back premultiplied RGBA; ImageData is straight alpha
  const src = new Uint8ClampedArray(data, 0, width * height * 4);
  const image = new ImageData(width, height);
  const out = image.data;
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3];
    if (a === 0) continue;
    const k = 255 / a;
    out[i] = Math.min(255, src[i] * k);
    out[i + 1] = Math.min(255, src[i + 1] * k);
    out[i + 2] = Math.min(255, src[i + 2] * k);
    out[i + 3] = a;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return canvas;
}
