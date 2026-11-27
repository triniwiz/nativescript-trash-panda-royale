/**
 * NativeScript: on-screen controls for phones and tablets (upstream is keyboard, mouse or a
 * gamepad only). They are a gamepad drawn over the game in the HUD's own style: a stick under
 * each thumb, wherever it lands (the left half moves and drives, the right half aims, and turns
 * the camera over the raccoon's back), and the pad's buttons in the GTA V layout Controls
 * already maps, each with what it does. They drive Controls' VirtualPad, so the game reads
 * them as a pad: the same aim, taps and hints (whose glyphs match the buttons here).
 */
import { Container, Graphics, Text } from "pixi.js";
import { BTN, type Controls, type TouchLayer, type VirtualPad } from "./Controls.js";
import { padGlyph, type PadButton } from "./padGlyphs.js";

const INK = 0x2b2340;
const CREAM = 0xfff6ec;
const SHEET = 0x1a1430;
const SUN = 0xffd23f;
const FONT = "'Barlow Semi Condensed', 'Arial Narrow', system-ui, sans-serif";

/** A stick past this (of its reach) runs: there's no A to hold down with a thumb on the stick. */
const RUN_AT = 0.92;

interface ButtonSpec {
  /** Its glyph, and the standard-mapping button it holds (none: FIRE, see VirtualPad.fire). */
  glyph: PadButton;
  button: number | null;
  label: string;
  /** Its radius, and its offset from FIRE's centre held sideways and upright, in units of `k`. */
  r: number;
  wide: [number, number];
  tall: [number, number];
}

/**
 * FIRE under the right thumb. Sideways, the rest in two low rows left of it (the minimap has the
 * top right); upright, in two arcs around it (the screen's too narrow for rows).
 */
const BUTTONS: ButtonSpec[] = [
  { glyph: "rt", button: null, label: "FIRE", r: 44, wide: [0, 0], tall: [0, 0] },
  { glyph: "x", button: BTN.X, label: "JUMP", r: 30, wide: [-100, 12], tall: [-98, 0] },
  { glyph: "y", button: BTN.Y, label: "USE", r: 30, wide: [-86, -56], tall: [0, -98] },
  { glyph: "lt", button: BTN.LT, label: "STINK BOMB", r: 28, wide: [-172, 12], tall: [-69, -69] },
  { glyph: "rb", button: BTN.RB, label: "SWAP", r: 24, wide: [-158, -56], tall: [-165, -29] },
  { glyph: "b", button: BTN.B, label: "TAUNT", r: 23, wide: [-240, 12], tall: [-119, -119] },
  { glyph: "r3", button: BTN.R3, label: "CAMERA", r: 23, wide: [-228, -56], tall: [-29, -165] },
];

interface Button {
  spec: ButtonSpec;
  view: Container;
  x: number;
  y: number;
  r: number;
}

type Hold =
  | { kind: "stick"; side: "left" | "right"; ox: number; oy: number }
  | { kind: "button"; button: Button };

export class TouchControls implements TouchLayer {
  readonly root = new Container({ label: "touch controls" });
  private readonly pad: VirtualPad;
  private readonly sticks = new Graphics();
  private readonly buttons: Button[] = [];
  private readonly holds = new Map<number, Hold>();
  /** Where each stick is now (its base where the thumb landed, and the thumb), or null. */
  private stickAt: Record<"left" | "right", { ox: number; oy: number; x: number; y: number } | null> = { left: null, right: null };
  private w = 0;
  private h = 0;
  private k = 1;
  /** How far above the bottom inset the buttons reach (dp). */
  private top = 0;
  private insets = { top: 0, right: 0, bottom: 0, left: 0 };

  constructor(private controls: Controls) {
    this.pad = controls.virtualPad!;
    this.root.addChild(this.sticks);
    for (const spec of BUTTONS) {
      const view = new Container();
      this.root.addChild(view);
      this.buttons.push({ spec, view, x: 0, y: 0, r: 0 });
    }
  }

  /** On (in a round) or off (the menu): off lets go of everything. */
  set enabled(on: boolean) {
    this.root.visible = on;
    this.controls.touchLayer = on ? this : null;
    if (!on) this.letGo();
  }

  get enabled() {
    return this.root.visible;
  }

  /** The window (dp), and the safe area the controls keep inside. */
  layout(w: number, h: number, insets = this.insets) {
    this.w = w;
    this.h = h;
    this.insets = insets;
    // (a phone's short side is about 400 dp: a tablet's buttons grow, a little)
    this.k = Math.max(0.75, Math.min(1.35, Math.min(w, h) / 420));
    const k = this.k;
    const fx = w - insets.right - 64 * k;
    const fy = h - insets.bottom - 60 * k;
    this.top = 0;
    for (const b of this.buttons) {
      const [dx, dy] = w > h ? b.spec.wide : b.spec.tall;
      b.x = fx + dx * k;
      b.y = fy + dy * k;
      this.top = Math.max(this.top, h - insets.bottom - (b.y - b.spec.r * k));
      b.r = b.spec.r * k;
      this.drawButton(b, false);
    }
    this.drawSticks();
  }

  /** How much of the bottom edge the controls take (dp): the HUD keeps its bottom items above it. */
  reserved() {
    // the left stick's ring; upright, the buttons span the middle too
    const stick = (96 + 58 + 12) * this.k;
    return this.w > this.h ? stick : Math.max(stick, this.top + 12 * this.k);
  }

  /** The thumb within the stick's reach. */
  private reach() {
    return 58 * this.k;
  }

  private drawButton(b: Button, pressed: boolean) {
    const { view, r, spec } = b;
    view.removeChildren().forEach((c) => c.destroy({ children: true }));
    view.position.set(b.x, b.y);
    const disc = new Graphics()
      .circle(0, 0, r)
      .fill({ color: SHEET, alpha: pressed ? 0.6 : 0.35 })
      .stroke({ width: Math.max(2, r * 0.07), color: pressed ? SUN : CREAM, alpha: pressed ? 1 : 0.55 });
    view.addChild(disc);
    const glyph = padGlyph(spec.glyph, r * (spec.label === "FIRE" ? 0.78 : 0.95));
    glyph.y = -r * 0.12;
    view.addChild(glyph);
    const label = new Text({
      text: spec.label,
      style: {
        fontFamily: FONT,
        fontWeight: "800",
        fontSize: Math.round(Math.max(9, r * 0.27)),
        fill: CREAM,
        stroke: { color: INK, width: 3, join: "round" },
        align: "center",
      },
    });
    label.anchor.set(0.5, 0);
    label.y = r * 0.42;
    view.addChild(label);
    view.scale.set(pressed ? 0.92 : 1);
  }

  /** The sticks where thumbs are on them; where none is, a faint ring shows where to put one. */
  private drawSticks() {
    const g = this.sticks.clear();
    const k = this.k;
    const reach = this.reach();
    for (const side of ["left", "right"] as const) {
      const at = this.stickAt[side];
      if (at) {
        g.circle(at.ox, at.oy, reach).fill({ color: SHEET, alpha: 0.3 }).stroke({ width: 3 * k, color: CREAM, alpha: 0.6 });
        g.circle(at.x, at.y, 26 * k).fill({ color: CREAM, alpha: 0.9 }).stroke({ width: 3 * k, color: INK });
      } else if (side === "left") {
        const ox = this.insets.left + 96 * k, oy = this.h - this.insets.bottom - 96 * k;
        g.circle(ox, oy, reach).stroke({ width: 3 * k, color: CREAM, alpha: 0.35 });
        g.circle(ox, oy, 26 * k).fill({ color: CREAM, alpha: 0.25 });
      }
    }
  }

  private buttonAt(x: number, y: number): Button | null {
    let best: Button | null = null;
    let bestD = Infinity;
    for (const b of this.buttons) {
      // (a hair bigger than drawn: the arcs leave room so no two overlap)
      const d = Math.hypot(x - b.x, y - b.y);
      if (d <= b.r * 1.1 && d < bestD) {
        best = b;
        bestD = d;
      }
    }
    return best;
  }

  pointer(type: "down" | "move" | "up", e: { pointerId: number; clientX: number; clientY: number }) {
    if (!this.enabled) return;
    const id = e.pointerId ?? 0;
    const x = e.clientX, y = e.clientY;
    if (type === "down") {
      const button = this.buttonAt(x, y);
      if (button) {
        this.holds.set(id, { kind: "button", button });
        this.press(button, true);
        return;
      }
      const side = x < this.w / 2 ? "left" : "right";
      // one thumb per stick: a second one on the same side is ignored
      if (this.stickAt[side]) return;
      this.holds.set(id, { kind: "stick", side, ox: x, oy: y });
      this.stickAt[side] = { ox: x, oy: y, x, y };
      this.drawSticks();
      return;
    }
    const hold = this.holds.get(id);
    if (!hold) return;
    if (type === "move") {
      if (hold.kind === "stick") this.moveStick(hold.side, hold.ox, hold.oy, x, y);
      return;
    }
    this.holds.delete(id);
    if (hold.kind === "button") this.press(hold.button, false);
    else this.endStick(hold.side);
  }

  private press(b: Button, on: boolean) {
    if (b.spec.button === null) this.pad.fire = on;
    else this.pad.setButton(b.spec.button, on);
    this.drawButton(b, on);
  }

  private moveStick(side: "left" | "right", ox: number, oy: number, x: number, y: number) {
    const reach = this.reach();
    let dx = x - ox, dy = y - oy;
    const d = Math.hypot(dx, dy);
    if (d > reach) {
      dx = (dx / d) * reach;
      dy = (dy / d) * reach;
    }
    this.stickAt[side] = { ox, oy, x: ox + dx, y: oy + dy };
    // (pad axes: x right, y down, -1..1)
    this.pad.setStick(side, dx / reach, dy / reach);
    if (side === "left") this.pad.setButton(BTN.A, d >= reach * RUN_AT);
    this.drawSticks();
  }

  private endStick(side: "left" | "right") {
    this.stickAt[side] = null;
    this.pad.setStick(side, 0, 0);
    if (side === "left") this.pad.setButton(BTN.A, false);
    this.drawSticks();
  }

  private letGo() {
    this.holds.clear();
    this.stickAt.left = this.stickAt.right = null;
    this.pad.release();
    for (const b of this.buttons) this.drawButton(b, false);
    this.drawSticks();
  }
}
