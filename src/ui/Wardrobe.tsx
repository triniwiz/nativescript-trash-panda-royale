import { useEffect, useRef, useState } from 'react';
import { ON_XBOX } from '../client/Controls.js';
// Xbox: the game reads the pad itself, so XAML focus stays off the buttons (no second A press)
const PAD_ONLY = ON_XBOX ? -1 : undefined;
import type { Canvas } from '@nativescript/canvas';
import {
  ACC_COLORS, BACKS, BELLIES, FACES, FURS, HEADS, NECKS, packOutfit, tintable, unpackOutfit, type Outfit, type Swatch, type Wear,
} from '../shared/outfit.js';
import { OutfitThumbs } from '../client/outfitThumbs.js';
import { menu, previewLook, setLook } from '../game/host';
import { hex } from './theme';

type ColorKey = 'fur' | 'belly' | 'acc';
type Slot = 'head' | 'face' | 'neck' | 'back';
/** The colour pickers: what each sets, its name on the menu, and its colours. */
const COLORS: { key: ColorKey; label: string; list: Swatch[] }[] = [
  { key: 'fur', label: 'fur', list: FURS },
  { key: 'belly', label: 'belly', list: BELLIES },
  { key: 'acc', label: 'gear', list: ACC_COLORS },
];

let thumbs: OutfitThumbs | null = null;
const thumbsLoaded: Promise<OutfitThumbs | null> = OutfitThumbs.load().then(
  (t) => (thumbs = t),
  (e): null => {
    console.warn('outfit pictures failed to load', e);
    return null;
  },
);

/** Pictures of the hats and extras, painted in the gear colour once the atlas is in. */
export function useThumbs() {
  const [t, setT] = useState(thumbs);
  useEffect(() => {
    if (!t) void thumbsLoaded.then(setT);
  }, []);
  return t;
}

/** A canvas showing accessory `node` in gear colour `color` (upstream: OutfitThumbs.paint). */
export function Thumb({ node, color, size }: { node: string; color: number; size: number }) {
  const t = useThumbs();
  const canvas = useRef<Canvas | null>(null);
  const paint = () => {
    const c = canvas.current;
    if (!c || !t) return;
    c.width = c.height = t.px;
    t.paint(c as unknown as HTMLCanvasElement, node, color);
  };
  const latestPaint = useRef(paint);
  latestPaint.current = paint;
  useEffect(paint, [t, node, color]);
  // Windows/Xbox: a canvas's swapchain takes the scale for its laid-out size at its next
  // present. Painted before XAML has sized it (the first time the wardrobe opens), a picture
  // would stay at its pixel size, 2-3 times too big, so it's painted again as layout settles.
  // Hidden until then, so the oversized first frame never shows.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!t) return;
    const timers = [50, 200, 600].map((ms) => setTimeout(() => {
      latestPaint.current();
      if (ms === 200) setShown(true);
    }, ms));
    return () => timers.forEach(clearTimeout);
  }, [t]);
  // nothing to draw until the pictures are in: hold the place
  if (!t) return <div style={{ width: size, height: size }} />;
  return (
    <canvas
      style={{ width: size, height: size, opacity: shown ? 1 : 0 }}
      onLoaded={({ object }) => {
        canvas.current = object;
        paint();
      }}
    />
  );
}

/**
 * The wardrobe (upstream's OutfitPicker): a row of hats, a row of extras (a slot each for the
 * face, the neck and the back), and the three colours, each opening its palette under them.
 * A picture puts it on, a second tap takes it off. Every change dresses the raccoon.
 */
export function Wardrobe({ u }: { u: number }) {
  const look = menu.use((s) => s.look);
  const outfit = unpackOutfit(look);
  const [open, setOpen] = useState<ColorKey | null>(null);
  const [gear, setGear] = useState<number | null>(null);
  const shownAcc = gear ?? outfit.acc;

  const pick = (change: (o: Outfit) => void) => {
    const o = { ...outfit };
    change(o);
    setLook(packOutfit(o));
  };

  const tiles = (slot: Slot, list: Wear[]) =>
    list.slice(1).map((wear, n) => {
      const i = n + 1;
      const on = outfit[slot] === i;
      return (
        <div
          key={`${slot}-${wear.id}`}
          className="relative flex flex-col items-center"
          style={{ width: 66 * u, opacity: on ? 1 : 0.72 }}
          onClick={() => pick((o) => (o[slot] = o[slot] === i ? 0 : i))}
        >
          <Thumb node={wear.node} color={ACC_COLORS[shownAcc].color} size={66 * u} />
          <div className="rounded-full" style={{ width: 30 * u, height: 3 * u, backgroundColor: on ? '#ffd23f' : 'transparent' }} />
        </div>
      );
    });

  const worn = [FACES[outfit.face], NECKS[outfit.neck], BACKS[outfit.back]].filter((w) => w.node).map((w) => w.label).join(' · ') || 'none';
  const canTint = tintable(outfit);

  const row = (label: string, value: string, children: React.ReactNode) => (
    <div className="flex flex-col" style={{ gap: 4 * u }}>
      <div className="flex flex-row items-baseline" style={{ gap: 10 * u }}>
        <span className="font-body-bold uppercase text-mist" style={{ fontSize: 12 * u }}>
          {label}
        </span>
        <span className="font-body-semibold text-sun" style={{ fontSize: 17 * u }}>
          {value}
        </span>
      </div>
      <div className="flex flex-row flex-wrap items-center" style={{ gap: 6.8 * u }}>
        {children}
      </div>
    </div>
  );

  const palette = open && COLORS.find((c) => c.key === open)!;
  return (
    <div className="flex flex-col" style={{ gap: 14 * u }}>
      {row('hat', outfit.head ? HEADS[outfit.head].label : 'none', tiles('head', HEADS))}
      {row('extras', worn, [
        ...tiles('face', FACES),
        <div key="gap1" style={{ width: 16 * u }} />,
        ...tiles('neck', NECKS),
        <div key="gap2" style={{ width: 16 * u }} />,
        ...tiles('back', BACKS),
      ])}
      <div className="flex flex-row" style={{ gap: 12 * u, marginTop: 4 * u }}>
        {COLORS.map(({ key, label, list }) => {
          const s = list[outfit[key]];
          const disabled = key === 'acc' && !canTint;
          const expanded = open === key;
          return (
            <div
              key={key}
              className="flex flex-1 flex-row items-center"
              style={{ gap: 10 * u, opacity: disabled ? 0.35 : 1 }}
              onClick={() => !disabled && setOpen(expanded ? null : key)}
            >
              <div
                className="rounded-full"
                style={{
                  width: 30 * u,
                  height: 30 * u,
                  backgroundColor: hex(s.color),
                  borderWidth: (expanded ? 3 : 2.5) * u,
                  borderColor: expanded ? '#ffd23f' : 'rgba(255,255,255,0.35)',
                }}
              />
              <div className="flex flex-col">
                <span className="font-body-bold uppercase text-mist" style={{ fontSize: 11 * u }}>
                  {label}
                </span>
                <span className="font-body-semibold" style={{ fontSize: 18 * u, color: expanded ? '#ffd23f' : '#ece8ff' }}>
                  {`${s.label} ${expanded ? '▴' : '▾'}`}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      {palette ? (
        <div className="flex flex-row flex-wrap items-center" style={{ gap: 10 * u }}>
          {palette.list.map((s, i) => {
            const on = outfit[palette.key] === i;
            return (
              <button tabIndex={PAD_ONLY}
                key={s.id}
                className="rounded-full"
                style={{
                  width: 28 * u,
                  height: 28 * u,
                  backgroundColor: hex(s.color),
                  borderWidth: (on ? 3 : 2.5) * u,
                  borderColor: on ? '#ffffff' : 'rgba(255,255,255,0.35)',
                  marginLeft: palette.key === 'fur' && s.rare && !palette.list[i - 1]?.rare ? 10 * u : 0,
                }}
                onClick={() => {
                  setGear(null);
                  previewLook(null);
                  setOpen(null);
                  pick((o) => (o[palette.key] = i));
                }}
              />
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
