import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ON_XBOX } from '../client/Controls.js';
// Xbox: the game reads the pad itself, so XAML focus stays off the buttons (no second A press)
const PAD_ONLY = ON_XBOX ? -1 : undefined;
import type { View } from '@nativescript/core';
import { Utils } from '@nativescript/core';
import { menu, play, rollName, setLook, setName, setPin, setSheet } from '../game/host';
import { randomOutfit } from '../shared/outfit.js';
import { padChip, type PadButton } from '../client/padGlyphs.js';
import type { PadStyle } from '../client/Controls.js';
import { menuLayout, type Box } from './layout';
import { Stage } from './Stage';
import { Thumb, Wardrobe } from './Wardrobe';
import { LoadingScreen } from './LoadingScreen';
import { INK, MIST, PINK, SHEET, SUN, SUN_FILL, inkOutline, softShadow } from './theme';

/**
 * A Box as absolute-position style, every edge and size set: one the layout leaves free is
 * `auto`, not left out. (Left out, the view kept the old value when the layout changed, e.g.
 * PLAY!'s `left: 0` from the phone layout after rotating to landscape.)
 */
const at = (b: Box) =>
  ({
    position: 'absolute',
    left: b.left ?? 'auto',
    right: b.right ?? 'auto',
    top: b.top ?? 'auto',
    bottom: b.bottom ?? 'auto',
    width: b.width ?? 'auto',
    height: b.height ?? 'auto',
  }) as Record<string, unknown>;

/**
 * The start screen over the town (upstream's #menu): the logo, your raccoon on the stage with
 * your name over its head and DRESS ME UP! at its feet, the keys, and PLAY!. DRESS ME UP! (or
 * "credits") slides a dark sheet in with the wardrobe (or the credits) on it, and the raccoon
 * makes room. Wide windows and phones are laid out as upstream does (src/ui/layout.ts).
 */
export function Menu() {
  const s = menu.use();
  if (!s.visible) return null;
  const open = s.sheet !== null;
  const L = menuLayout(s.width || 1100, s.height || 760, s.insets, open);
  const { u } = L;
  // (a touch screen's own pad is in-game only: on the menu you tap, so no button glyphs)
  const pads = s.device === 'pad' && !s.touch;

  return (
    <>
      {open ? <Sheet u={u} portrait={L.portrait} sheet={L.sheet} band={L.band} width={s.width || 1100} height={s.height || 760} /> : null}

      <Stage className="" style={at(L.stage)} />

      {L.title ? <img src="~/assets/logo.webp" style={at(L.title) as any} /> : null}

      {s.staged && !s.joining && s.sheet !== 'credits' ? <NameTag u={u} /> : null}
      {s.staged && !s.joining && s.sheet !== 'credits' ? <DressButton u={u} dy={L.dressDy} dressing={s.sheet === 'dressing'} pads={pads} /> : null}

      {s.sheet === 'dressing' ? (
        <scroll style={at(L.onSheet) as any}>
          <div className="flex flex-col" style={{ paddingBottom: 28 * u }}>
            <div className="flex flex-row items-baseline justify-between" style={{ marginBottom: 18 * u }}>
              <span className="font-display text-white" style={{ fontSize: 34 * u }}>
                YOUR RACCOON
              </span>
              <button tabIndex={PAD_ONLY} className="font-body-bold text-sun" style={{ fontSize: 18 * u }} onClick={() => setLook(randomOutfit(Math.random), true)}>
                {pads ? <>🎲 surprise me <Kbd pad="y" size={18 * u} /></> : '🎲 surprise me'}
              </button>
            </div>
            <Wardrobe u={u} />
          </div>
        </scroll>
      ) : null}

      {s.sheet === 'credits' ? <Credits u={u} box={L.onSheet} pads={pads} /> : null}

      {L.foot && s.sheet !== 'credits' ? <Foot u={u} box={L.foot} center={L.foot.center} pads={pads} touch={s.touch} shade={s.sheet !== 'dressing'} /> : null}

      {!s.joining && !(L.portrait && open) ? <DemoTab u={u} top={s.insets.top} right={s.insets.right} centerIn={L.portrait ? s.width : 0} /> : null}

      <PlayButton u={u} box={L.play} portrait={L.portrait} width={s.width || 1100} />

      {!s.loaded ? <LoadingScreen /> : null}
    </>
  );
}

/**
 * The sheet the wardrobe and the credits sit on (upstream's #sheet): dark, its edge slanted with a
 * sunny band along it. Wide windows: down its right side; phones: across its top.
 */
function Sheet({ u, portrait, sheet, band, width, height }: { u: number; portrait: boolean; sheet: Box; band: Box; width: number; height: number }) {
  const BAND = 12 * u;
  if (portrait) {
    const CUT = 46 * u;
    const top = band.top ?? 0;
    const H = height - top;
    const box = { position: 'absolute', left: 0, top, width, height: H };
    return (
      <>
        <div style={{ ...box, backgroundColor: SHEET, backdropFilter: 'blur(8px)', clipPath: `polygon(0px ${CUT + BAND}px, ${width}px ${BAND}px, ${width}px ${H}px, 0px ${H}px)` } as any} />
        <div style={{ ...box, backgroundColor: SUN, clipPath: `polygon(0px ${CUT}px, ${width}px 0px, ${width}px ${BAND}px, 0px ${CUT + BAND}px)` } as any} />
      </>
    );
  }
  const CUT = 90 * u;
  // (upstream's width: the side, its padding, the cut and the band)
  const W = (sheet.width ?? 0) + CUT + BAND;
  const box = { position: 'absolute', left: 0, top: 0, width: W, height };
  return (
    <>
      <div style={{ ...box, backgroundColor: SHEET, backdropFilter: 'blur(8px)', clipPath: `polygon(0px 0px, ${W - BAND}px 0px, ${W - BAND - CUT}px ${height}px, 0px ${height}px)` } as any} />
      <div style={{ ...box, backgroundColor: SUN, clipPath: `polygon(${W - BAND}px 0px, ${W}px 0px, ${W - CUT}px ${height}px, ${W - CUT - BAND}px ${height}px)` } as any} />
    </>
  );
}

/** A key cap's worth of text: sunny, bold (upstream's <kbd>), or a pad button in its colour. */
function Kbd({ children, pad, size = 16 }: { children?: ReactNode; pad?: PadButton; size?: number }) {
  const style = menu.use((s) => s.padStyle);
  if (pad) return <PadChipView pad={pad} style={style} size={size} />;
  return <span className="font-body-bold text-sun">{children}</span>;
}

/**
 * A pad button drawn like the HUD's glyphs (padGlyphs.ts): a cap over a darker lip, both
 * ink-outlined, the label in the cap. `size`: the text it sits in (the glyph is 1.5× as tall).
 */
function PadChipView({ pad, style, size }: { pad: PadButton; style: PadStyle; size: number }) {
  const c = padChip(pad, style);
  const g = size * 1.5;
  const line = Math.max(2, g * 0.09);
  const border = Math.max(1, line * 0.55);
  const drop = line * 0.9;
  const [rt, rb] = [c.radius[0] * g, c.radius[1] * g];
  const label = (
    <span
      className="font-body-bold"
      style={{ fontSize: c.text * g, lineHeight: '1', color: c.outlined ? '#ffffff' : c.ink, textShadow: c.outlined ? inkOutline(c.text * g * 0.8) : undefined } as any}
    >
      {c.label}
    </span>
  );
  return (
    <div
      className="flex items-center justify-center"
      style={{
        width: c.w * g,
        height: c.h * g,
        marginLeft: size * 0.12,
        marginRight: size * 0.12,
        marginBottom: drop,
        backgroundColor: c.top,
        borderWidth: border,
        borderColor: c.ink,
        borderStyle: 'solid',
        borderTopLeftRadius: rt,
        borderTopRightRadius: rt,
        borderBottomLeftRadius: rb,
        borderBottomRightRadius: rb,
        // the lip below the cap, and its ink outline
        boxShadow: `0 ${drop}px 0 0 ${c.lip}, 0 ${drop}px 0 ${border}px ${c.ink}`,
      } as any}
    >
      {c.dish ? (
        <div
          className="flex items-center justify-center"
          style={{ width: c.dish * g, height: c.dish * g, borderRadius: (c.dish * g) / 2, backgroundColor: '#e6ddf2', borderWidth: Math.max(1, line * 0.45), borderStyle: 'solid', borderColor: 'rgba(43, 35, 64, 0.5)' } as any}
        >
          {label}
        </div>
      ) : (
        label
      )}
    </div>
  );
}

/**
 * Pins a view to where MenuStage puts it each frame (`which`): centred on x, and `lift` (0..1
 * of its height) above y, then `dy` lower. Moved with translate, not React: it changes every frame.
 */
function usePinned(which: 'tag' | 'button' | 'hint', lift: number, dy = 0) {
  const view = useRef<View | null>(null);
  useEffect(() => {
    setPin(which, (x, y) => {
      const v = view.current;
      if (!v) return;
      const size = v.getActualSize();
      v.translateX = x - size.width / 2;
      v.translateY = y - size.height * lift + dy;
    });
    return () => setPin(which, null);
  }, [which, lift, dy]);
  return (args: { object: View }) => {
    view.current = args.object;
  };
}

/** Your name over the raccoon's head (type over it, or roll the dice). */
function NameTag({ u }: { u: number }) {
  const name = menu.use((s) => s.name);
  const placeholder = menu.use((s) => s.placeholder);
  const onLoaded = usePinned('tag', 1);
  return (
    <div className="absolute left-0 top-0 flex flex-row items-center" style={{ gap: 8 * u }} onLoaded={onLoaded}>
      <input
        // upstream: #name::placeholder { color: rgba(255,255,255,.75) }; native placeholders default to the theme's grey/black
        className="font-display text-center text-white placeholder:text-[rgba(255,255,255,0.75)]"
        style={{
          width: 250 * u,
          fontSize: 44 * u,
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          borderLeftWidth: 0,
          borderRightWidth: 0,
          borderBottomWidth: 3 * u,
          borderStyle: 'dashed',
          borderColor: 'rgba(255,255,255,0.55)',
          paddingBottom: 1 * u,
          letterSpacing: 0.04,
          textShadow: inkOutline(44 * u),
        }}
        maxLength={14}
        // Xbox: out of XAML focus, or the A that starts the game also opens the on-screen keyboard
        tabIndex={PAD_ONLY}
        value={name}
        placeholder={placeholder}
        onInput={(e: any) => setName(String(e?.target?.value ?? e?.data ?? ''))}
        onReturnPress={() => void play()}
      />
      <button tabIndex={PAD_ONLY} style={{ fontSize: 28 * u, opacity: 0.85, textShadow: inkOutline(28 * u) } as any} onClick={rollName}>
        🎲
      </button>
    </div>
  );
}

/** DRESS ME UP! at the raccoon's feet (LOOKIN' GOOD! while dressing), with a pink top hat. */
function DressButton({ u, dy, dressing, pads }: { u: number; dy: number; dressing: boolean; pads: boolean }) {
  const onLoaded = usePinned('button', 0, dy);
  return (
    <div
      className="absolute left-0 top-0 flex flex-row items-center"
      style={{ gap: 4 * u, rotate: -3 } as any}
      onLoaded={onLoaded}
      onClick={() => setSheet(dressing ? null : 'dressing')}
    >
      <div style={{ rotate: -14 } as any}>
        <Thumb node="acc_tophat" color={0xff5d8f} size={50 * u} />
      </div>
      <span className="font-display text-sun" style={{ fontSize: 40 * u, letterSpacing: 0.04, textShadow: inkOutline(40 * u) } as any}>
        {dressing ? "LOOKIN' GOOD!" : 'DRESS ME UP!'}
      </span>
      {pads ? (
        <span style={{ fontSize: 24 * u, marginLeft: 4 * u }}>
          <Kbd pad="x" size={24 * u} />
        </span>
      ) : null}
    </div>
  );
}

/** The keys (or a pad's buttons), and who made it. */
function Foot({ u, box, center, pads, touch, shade }: { u: number; box: Box; center: boolean; pads: boolean; touch: boolean; shade: boolean }) {
  const keys: [ReactNode, string][] = touch
    ? [
        [<Kbd key="l">left thumb</Kbd>, 'scurry, drive'],
        [<Kbd key="r">right thumb</Kbd>, 'aim'],
        [<Kbd key="f">FIRE</Kbd>, 'pop'],
        [<Kbd key="g">STINK BOMB</Kbd>, 'hold, let go: throw'],
        [<Kbd key="u">USE</Kbd>, 'steal a car, hide in a can'],
      ]
    : pads
    ? [
        [<Kbd key="ls" pad="ls" size={16 * u} />, 'scurry'],
        [<Kbd key="rs" pad="rs" size={16 * u} />, 'aim'],
        [<Kbd key="rt" pad="rt" size={16 * u} />, 'pop'],
        [<Kbd key="y" pad="y" size={16 * u} />, 'steal a car, hide in a can'],
        [<Kbd key="lt" pad="lt" size={16 * u} />, 'hold, let go: stink bomb'],
        [<Kbd key="r3" pad="r3" size={16 * u} />, 'camera'],
        [<Kbd key="menu" pad="menu" size={16 * u} />, 'all the buttons'],
      ]
    : [
        [<Kbd key="wasd">WASD</Kbd>, 'scurry'],
        [<Kbd key="mouse">mouse</Kbd>, 'aim, click to pop'],
        [<Kbd key="e">E</Kbd>, 'steal a car, hide in a can'],
        [<Kbd key="g">G</Kbd>, 'hold, let go: stink bomb'],
        [<Kbd key="c">C</Kbd>, 'camera'],
        [<Kbd key="f1">F1</Kbd>, 'all the keys'],
      ];
  const justify = center ? 'justify-center' : '';
  return (
    <div className="flex flex-col" style={{ ...at(box), gap: 8 * u, paddingTop: 16 * u } as any}>
      {/* upstream's #foot::before: a line through the keys, its shadow spread over them and blurred out */}
      {shade ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: '58%', height: 0, boxShadow: `0 0 ${60 * u}px ${64 * u}px rgba(26, 20, 48, 0.5)` } as any} />
      ) : null}
      {pads ? (
        // pad buttons are boxes (PadChipView): each with its words, in a row that wraps (MasonKit
        // doesn't make room for a box nested in a run of text)
        <div className={`flex flex-row flex-wrap items-center ${justify}`} style={{ rowGap: 6 * u } as any}>
          {keys.map(([k, what], i) => (
            <div key={i} className="flex flex-row items-center">
              {k}
              <span className="font-body-medium" style={{ fontSize: 16 * u, color: '#ddd6fb', textShadow: softShadow(u), marginLeft: 3 * u, marginRight: 4 * u } as any}>
                {`${what}${i < keys.length - 1 ? '\u00a0·' : ''}`}
              </span>
            </div>
          ))}
        </div>
      ) : (
        /* one paragraph of inline text, as upstream's .keys: it wraps like a sentence */
        <p className={`font-body-medium ${center ? 'text-center' : ''}`} style={{ fontSize: 16 * u, lineHeight: '1.5', color: '#ddd6fb', textShadow: softShadow(u) } as any}>
          {keys.map(([k, what], i) => (
            <span key={i}>
              {k}
              {` ${what}${i < keys.length - 1 ? ' · ' : ''}`}
            </span>
          ))}
        </p>
      )}
      <div className={`flex flex-row flex-wrap items-center ${justify}`}>
        <span className="font-body-medium text-mist" style={{ fontSize: 13 * u, opacity: 0.8, textShadow: softShadow(u) } as any}>
          multiplayer by Colyseus 0.18 · rendered with PixiJS 3D
        </span>
        <button tabIndex={PAD_ONLY} className="font-body-bold text-sun" style={{ fontSize: 13 * u, marginLeft: 10 * u, textShadow: softShadow(u) } as any} onClick={() => setSheet('credits')}>
          credits
        </button>
      </div>
    </div>
  );
}

/** Who made what, on the sheet, and BACK. */
function Credits({ u, box, pads }: { u: number; box: Box; pads: boolean }) {
  const roll: [string, string, string?][] = [
    ['a game by', 'Endel Dreyer'],
    ['multiplayer', 'Colyseus', 'colyseus.io'],
    ['rendering', 'PixiJS + PixiJS 3D', 'pixijs.com'],
    ['soundtrack', 'Trash Panda Caper & Dumpster Dash', 'made with endel/claude-soundtrack-composer'],
    ['native port', 'NativeScript + @nativescript/canvas', 'nativescript.org'],
  ];
  return (
    <div className="flex flex-col" style={{ ...at(box), gap: 18 * u } as any}>
      <span className="font-display text-white" style={{ fontSize: 34 * u }}>
        CREDITS
      </span>
      {roll.map(([dt, who, dd]) => (
        <div key={dt} className="flex flex-col" style={{ gap: 3 * u }}>
          <span className="font-body-bold uppercase text-mist" style={{ fontSize: 12 * u }}>
            {dt}
          </span>
          <span className="font-display text-white" style={{ fontSize: 32 * u }}>
            {who}
          </span>
          {dd ? (
            <span className="font-body-medium" style={{ fontSize: 16 * u, color: '#ddd6fb' }}>
              {dd}
            </span>
          ) : null}
        </div>
      ))}
      <div className="flex-1" />
      <div className="flex flex-row items-baseline" onClick={() => setSheet(null)}>
        <span className="font-display text-sun" style={{ fontSize: 34 * u }}>
          ← BACK
        </span>
        <span style={{ fontSize: 15 * u, marginLeft: 6 * u }}>{pads ? <Kbd pad="b" size={15 * u} /> : <Kbd>Esc</Kbd>}</span>
      </div>
    </div>
  );
}

/**
 * PLAY! (upstream's #play): a sunny wedge in the bottom-right corner (along the bottom on a phone),
 * its left side slanted with a pink band along it and its top turned like the logo. Dark until the
 * game is ready, the sun filling it as it loads; then all sun, with speed stripes along the slant,
 * ink letters standing out of it. Its words keep off the home indicator.
 */
function PlayButton({ u, box, portrait, width }: { u: number; box: Box & { inset: { right: number; bottom: number; left: number } }; portrait: boolean; width: number }) {
  const s = menu.use();
  const ready = s.staged;
  const big = s.canPlay && s.playLabel === 'PLAY!';
  const { inset, ...edges } = box;
  // (--s: the slant, --t: how far the top drops at the left, --b: the pink band)
  const S = (portrait ? 40 : 64) * u;
  const T = (portrait ? 22 : 26) * u;
  const B = 12 * u;
  const W = edges.width ?? width;
  const H = edges.height ?? 0;
  const label = ready ? (big ? (portrait ? 84 : 106) : 80) * u : 64 * u;
  const stripes = `repeating-linear-gradient(115deg, rgba(255, 255, 255, 0) 0px ${26 * u}px, rgba(255, 255, 255, 0.16) ${26 * u}px ${40 * u}px)`;
  const layer = { position: 'absolute', left: 0, top: 0, width: W, height: H };
  return (
    // (a div: MasonKit's <button> lays its children out inline, not as this column)
    <div
      className="flex flex-col items-center justify-center"
      style={
        {
          ...at(edges),
          gap: 2 * u,
          paddingTop: T,
          paddingRight: inset.right + 12 * u,
          paddingBottom: inset.bottom + 10 * u,
          paddingLeft: inset.left + S * 0.75 + B,
          isolation: 'isolate',
        } as any
      }
      onClick={() => void play()}
    >
      <div style={{ ...layer, zIndex: -2, backgroundColor: PINK, clipPath: `polygon(${S}px ${T}px, ${W}px 0px, ${W}px ${H}px, 0px ${H}px)` } as any} />
      <div style={{ ...layer, zIndex: -1, overflow: 'hidden', backgroundColor: SHEET, clipPath: `polygon(${S + B}px ${T}px, ${W}px 0px, ${W}px ${H}px, ${B}px ${H}px)` } as any}>
        <div style={{ position: 'absolute', left: 0, top: 0, height: H, width: W * (ready ? 1 : Math.max(0, Math.min(1, s.progress))), backgroundImage: `${stripes}, ${SUN_FILL}` } as any} />
      </div>
      <span
        className="font-display"
        style={{ fontSize: label, lineHeight: '0.9', letterSpacing: 0.04, rotate: -3, color: ready ? INK : '#fff', textShadow: ready ? `0 ${0.045 * label}px 0 rgba(170, 92, 0, 0.38)` : inkOutline(label) } as any}
      >
        {s.playLabel}
      </span>
      {s.status || (ready && s.canPlay && !s.touch) ? (
        <div className="flex flex-row items-center justify-center" style={{ rotate: -3, gap: 5 * u } as any}>
          <span
            className="font-body-bold text-center"
            style={{ fontSize: 15 * u, lineHeight: '1.2', letterSpacing: 0.06, color: ready ? INK : '#fff', textShadow: ready ? `0 ${0.045 * 15 * u}px 0 rgba(170, 92, 0, 0.38)` : inkOutline(15 * u) } as any}
          >
            {s.status || (s.device === 'pad' ? 'or press' : 'or press Enter')}
          </span>
          {!s.status && s.device === 'pad' ? <Kbd pad="a" size={15 * u} /> : null}
        </div>
      ) : null}
    </div>
  );
}

const SOURCE_URL = 'https://github.com/pixijs/open-games/tree/main/trash-panda-royale';

/**
 * The demo tab, top right (top centre on a phone; upstream's #demo): whose demo this is, and where
 * to get the source. A corner of the dark sheet hanging from the top, its left side slanted like
 * PLAY!'s with a sunny band along it, its bottom and its words turned like the logo.
 */
function DemoTab({ u, top, right, centerIn }: { u: number; top: number; right: number; centerIn: number }) {
  const S = 22 * u;
  const T = 8 * u;
  const B = 7 * u;
  const small = Math.max(11, 13 * u);
  const big = Math.max(20, 24 * u);
  // (sized up front: the slants are drawn to its corners)
  const W = S + B + 12 * u + big * 8.4 + 18 * u;
  const H = 10 * u + small * 1.2 + 2 * u + big + 12 * u + T;
  const layer = { position: 'absolute', left: 0, top: 0, width: W, height: H };
  return (
    <div
      className="flex flex-row items-center"
      style={
        {
          position: 'absolute',
          top,
          ...(centerIn ? { left: (centerIn - W) / 2 } : { right }),
          width: W,
          height: H,
          paddingTop: 10 * u,
          paddingRight: 18 * u,
          paddingBottom: 12 * u + T,
          paddingLeft: S + B + 12 * u,
          isolation: 'isolate',
        } as any
      }
      onClick={() => Utils.openUrl(SOURCE_URL)}
    >
      <div style={{ ...layer, zIndex: -1, backgroundColor: SUN, clipPath: `polygon(${S}px 0px, ${W}px 0px, ${W}px ${H - T}px, 0px ${H}px)` } as any} />
      <div style={{ ...layer, zIndex: -1, backgroundColor: SHEET, backdropFilter: 'blur(8px)', clipPath: `polygon(${S + B}px 0px, ${W}px 0px, ${W}px ${H - T}px, ${B}px ${H}px)` } as any} />
      <div className="flex flex-col" style={{ gap: 2 * u, rotate: -3 } as any}>
        <span className="font-body-bold" style={{ fontSize: small, lineHeight: '1.2', letterSpacing: 0.04, color: MIST, textShadow: softShadow(u) } as any}>
          Demo: Colyseus + PixiJS
        </span>
        <span className="font-display" style={{ fontSize: big, lineHeight: '1', letterSpacing: 0.04, color: SUN, textShadow: softShadow(u) } as any}>
          GET SOURCE-CODE →
        </span>
      </div>
    </div>
  );
}

export function useTip(tips: string[], ms = 5000) {
  const [i, setI] = useState(() => Math.floor(Math.random() * tips.length));
  useEffect(() => {
    const t = setInterval(() => setI((n) => n + 1), ms);
    return () => clearInterval(t);
  }, []);
  return tips[i % tips.length];
}
