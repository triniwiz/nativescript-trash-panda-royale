/** `0xrrggbb` → `#rrggbb`. */
export const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

/** Upstream's :root colours. */
export const INK = '#2b2340';
export const PINK = '#ff5d8f';
export const SUN = '#ffd23f';
export const SKY = '#6ec3ff';
export const SHEET = 'rgba(26, 20, 48, 0.9)';
export const MIST = '#cfc6f2';

/**
 * Upstream's ink outline for big words over the town (`#menu *`, `#loading *`): four offsets of
 * `--o: max(1.5px, .06em)`, a drop under the letters and a soft shadow, for text `fontSize` big.
 */
export function inkOutline(fontSize: number): string {
  const o = Math.max(1.5, 0.06 * fontSize);
  return [
    `${o}px ${o}px 0 ${INK}`,
    `${-o}px ${-o}px 0 ${INK}`,
    `${o}px ${-o}px 0 ${INK}`,
    `${-o}px ${o}px 0 ${INK}`,
    `0 ${0.1 * fontSize}px 0 ${INK}`,
    `0 ${0.18 * fontSize}px ${0.3 * fontSize}px rgba(10, 6, 24, 0.45)`,
  ].join(', ');
}

/** Upstream's soft shadow for text on the sheet, the keys and the demo tab. */
export const softShadow = (u: number) => `0 ${u}px ${3 * u}px rgba(10, 6, 24, 0.45)`;

/** The sun's fill (PLAY!, the loading bar): a warm gradient top to bottom. */
export const SUN_FILL = `linear-gradient(180deg, #ffe680 0%, ${SUN} 48%, #ffb627 100%)`;
