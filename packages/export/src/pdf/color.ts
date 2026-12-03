/** An sRGB colour with channels 0–1 and alpha 0–1. */
export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const NAMED: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  gray: '#808080',
  grey: '#808080',
  silver: '#c0c0c0',
  orange: '#ffa500',
  yellow: '#ffff00',
  purple: '#800080',
  navy: '#000080',
  teal: '#008080',
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function channel(token: string, max: number): number {
  const t = token.trim();
  if (t.endsWith('%')) return clamp01(Number.parseFloat(t) / 100);
  return clamp01(Number.parseFloat(t) / max);
}

/**
 * Parses the colour forms browsers return from `getComputedStyle` (`rgb()`, `rgba()`,
 * `color(srgb …)`, hex, a few names, `transparent`). Returns null for anything else
 * (`none`, `url(#…)`, wide-gamut spaces): callers may resolve those through a canvas.
 */
export function parseColor(input: string): Rgba | null {
  const s = input.trim().toLowerCase();
  if (!s || s === 'none') return null;
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  const hex = NAMED[s] ?? s;
  if (hex.startsWith('#')) {
    const h = hex.slice(1);
    const full =
      h.length === 3 || h.length === 4
        ? h
            .split('')
            .map((c) => c + c)
            .join('')
        : h;
    if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/.test(full)) return null;
    const n = (i: number) => Number.parseInt(full.slice(i, i + 2), 16) / 255;
    return { r: n(0), g: n(2), b: n(4), a: full.length === 8 ? n(6) : 1 };
  }
  let m = /^rgba?\(([^)]+)\)$/.exec(s);
  if (m?.[1]) {
    const parts = m[1].split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const [r = '0', g = '0', b = '0', a] = parts;
    return {
      r: channel(r, 255),
      g: channel(g, 255),
      b: channel(b, 255),
      a: a === undefined ? 1 : channel(a, 1),
    };
  }
  m = /^color\(srgb\s+([^)]+)\)$/.exec(s);
  if (m?.[1]) {
    const parts = m[1].split(/[\s/]+/).filter(Boolean);
    const [r = '0', g = '0', b = '0', a] = parts;
    return {
      r: channel(r, 1),
      g: channel(g, 1),
      b: channel(b, 1),
      a: a === undefined ? 1 : channel(a, 1),
    };
  }
  return null;
}
