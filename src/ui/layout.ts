import type { Insets } from '../platform/safe-area';

/** A box by its edges (dp from the window's edges); unset edges are free. */
export interface Box {
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
  width?: number;
  height?: number;
}

export interface MenuLayout {
  /** Design pixels → dp (upstream's --u). */
  u: number;
  portrait: boolean;
  /** Upstream's --pad. */
  pad: number;
  /** The logo (null: hidden, a phone with the sheet up). */
  title: Box | null;
  /** Where the raccoon poses. */
  stage: Box;
  /** The dark sheet, and the sunny band along its edge. */
  sheet: Box;
  band: Box;
  /** What's on the sheet: the wardrobe or the credits. */
  onSheet: Box;
  /** The keys and "credits" (null: hidden). */
  foot: (Box & { center: boolean }) | null;
  /** PLAY!: to the window's edges; `inset` keeps its words off the home indicator. */
  play: Box & { inset: Insets };
  /** The DRESS ME UP! hint's offset under the raccoon's feet. */
  dressDy: number;
}

const clamp = (lo: number, v: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Upstream's menu CSS (docs/upstream-index.html) for a window W × H dp with safe-area insets
 * `safe`: the wide layout, and under an aspect ratio of 3/4 the phone one (the logo on top,
 * the raccoon under it, the keys, and PLAY! along the bottom; the sheet slides up from the
 * bottom under the raccoon). The town is drawn edge to edge; everything here keeps to the
 * safe area, except the sheet and PLAY!, which reach the edges as backgrounds do.
 */
export function menuLayout(W: number, H: number, safe: Insets, open: boolean): MenuLayout {
  const portrait = W / H <= 3 / 4;
  // (the safe area's own size: what upstream's 100vw / 100vh are)
  const w = Math.max(1, W - safe.left - safe.right);
  const h = Math.max(1, H - safe.top - safe.bottom);

  if (portrait) {
    const u = clamp(0.62, Math.min((0.62 * h) / 760, w / 430), 1.5);
    const pad = 16 * u;
    const cut = 46 * u;
    const bandW = 12 * u;
    const playH = 138 * u;
    const top = safe.top + h * 0.46;
    const footH = 64 * u;
    const titleW = 260 * u;
    // (under the demo tab: upstream's #title margin-top on a phone)
    const titleTop = safe.top + 40 * u + Math.max(13.2, 15.6 * u) + Math.max(20, 24 * u);
    const titleH = (titleW * 819) / 1286;
    const sheetTop = top - cut * 0.4 - bandW;
    return {
      u,
      portrait,
      pad,
      title: open ? null : { left: (W - titleW) / 2, top: titleTop, width: titleW, height: titleH },
      stage: open
        ? { left: safe.left + pad, right: safe.right + pad, top: safe.top, height: top - safe.top }
        : { left: safe.left + pad, right: safe.right + pad, top: titleTop + titleH, bottom: safe.bottom + playH + 8 * u + footH },
      sheet: { left: 0, right: 0, top: sheetTop + bandW, bottom: 0 },
      band: { left: 0, right: 0, top: sheetTop, height: bandW },
      // (an explicit width as well as both edges: text inside wraps to it)
      onSheet: { left: safe.left + pad, width: W - safe.left - safe.right - pad * 2, top: top + 18 * u, bottom: safe.bottom + playH + 8 * u },
      foot: open ? null : { left: safe.left + pad, width: W - safe.left - safe.right - pad * 2, bottom: safe.bottom + playH + 8 * u, center: true },
      play: { left: 0, right: 0, bottom: 0, height: playH + safe.bottom, inset: { ...safe, top: 0 } },
      dressDy: 8 * u,
    };
  }

  const u = clamp(0.7, Math.min(h / 760, w / 1100), 1.7);
  const pad = 24 * u;
  const side = 430 * u;
  const playW = 480 * u;
  const playH = 160 * u;
  const left = safe.left + pad * 1.4;
  const footH = 64 * u;
  return {
    u,
    portrait,
    pad,
    title: { left: safe.left + pad, top: safe.top + 12 * u, width: 370 * u, height: (370 * u * 819) / 1286 },
    stage: {
      left: open ? left + side + pad * 3 : left,
      right: safe.right + pad,
      top: safe.top + pad,
      bottom: safe.bottom + pad + playH * 0.55,
    },
    sheet: { left: 0, top: 0, bottom: 0, width: left + side + pad * 2 },
    band: { top: 0, bottom: 0, left: left + side + pad * 2, width: 12 * u },
    onSheet: { left, top: safe.top + 263 * u, width: side, bottom: safe.bottom + pad + footH },
    foot: { left, width: side + pad * 2, bottom: safe.bottom + pad, center: false },
    play: { right: 0, bottom: 0, width: playW + safe.right, height: playH + safe.bottom, inset: { ...safe, top: 0, left: 0 } },
    dressDy: 8 * u,
  };
}
