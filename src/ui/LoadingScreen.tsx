import { menu } from '../game/host';
import { useTip } from './Menu';
import { INK, PINK, SHEET, SUN, SUN_FILL, inkOutline } from './theme';

/** Upstream's tips, one every few seconds while it loads. */
const TIPS = [
  'Hide in a trash can, but careful: a hit on the can pops you right back out.',
  'Trash cans hide weapons too. Dig through them!',
  'Jump into a car, a train or a ledge to climb up onto it.',
  'Trains keep to a timetable. Hop on a moving one to ride across town, or get flattened by it.',
  'A cup of coffee gives you the zoomies: run into a wall to crawl right up it.',
  'The longer you wind up a stink bomb, the further it flies.',
  'Steal a car and drift round the corners with the handbrake.',
  'Go down a manhole to scurry through the sewer. Nobody sees you down there, but the manholes you pass under rattle.',
  'On Garbage Day the garbage truck brings a golden dumpster full of loot. Follow the marker!',
  'The fumigation gas closes in every round: stay inside the circle on your minimap.',
  'Knocked out? You come back as a seagull: poop on the living and snatch their loot.',
  'The last raccoon standing wins, and wears the crown into the next round.',
  'Cars plough through hydrants, benches and trash bags, and send them flying.',
  "Bushes don't stop you: push right through them. Cars can too.",
];

/**
 * Over everything until the town and its shaders are ready (upstream's #loading): the logo, a
 * sunny striped bar, what it's doing, and a tip, in ink-outlined letters over a radial sky.
 */
export function LoadingScreen() {
  const s = menu.use();
  const tip = useTip(TIPS);
  const vw = (s.width || 440) / 100;
  const vh = (s.height || 760) / 100;
  const clamp = (lo: number, v: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const logo = Math.min(440, 72 * vw, 46 * vh);
  const track = Math.min(440, 80 * vw);
  const status = clamp(15, 2.3 * vh, 20);
  const tipSize = clamp(16, 2.5 * vh, 22);
  // (one stripe period is 22px across the 115deg stripes)
  const stripes = 'repeating-linear-gradient(115deg, rgba(255, 255, 255, 0) 0px 12px, rgba(255, 255, 255, 0.28) 12px 22px)';
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center text-center"
      style={{ gap: clamp(10, 2.2 * vh, 22), padding: 24, backgroundImage: 'radial-gradient(circle at 65% 35%, #c8ecff 0%, #8fd0ff 55%, #6ab6f5 100%)' } as any}
    >
      <img src="~/assets/logo.webp" style={{ width: logo, height: (logo * 819) / 1286, marginBottom: clamp(4, 1.5 * vh, 16) }} />
      <div style={{ width: track, height: 28, padding: 4, borderRadius: 14, backgroundColor: SHEET, borderWidth: 3, borderColor: INK, boxShadow: `0 4px 0 ${INK}` } as any}>
        <div
          style={{ height: '100%', width: Math.max(14, (track - 14) * Math.max(0.03, s.progress)), borderRadius: 8, overflow: 'hidden', backgroundImage: `${stripes}, ${SUN_FILL}` } as any}
        />
      </div>
      <span className="font-body-bold" style={{ minHeight: status * 1.3, fontSize: status, letterSpacing: 0.06, color: s.failed ? PINK : '#fff', textShadow: inkOutline(status) } as any}>
        {s.loadStatus}
      </span>
      <div className="flex flex-col items-center" style={{ maxWidth: Math.min(560, 88 * vw), minHeight: tipSize * 1.3 * 3, marginTop: clamp(6, 2 * vh, 20) }}>
        <span className="font-display" style={{ fontSize: tipSize * 1.4, letterSpacing: 0.08, color: SUN, textShadow: inkOutline(tipSize * 1.4) } as any}>
          TIP
        </span>
        <span className="font-body-semibold text-center" style={{ fontSize: tipSize, lineHeight: '1.3', color: '#fff', textShadow: inkOutline(tipSize) } as any}>
          {tip}
        </span>
      </div>
    </div>
  );
}
