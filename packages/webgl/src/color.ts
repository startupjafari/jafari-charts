import { parseColor } from '@startupjafari/charts-core';

/** Straight (not premultiplied) RGBA, channels 0–1. */
export type RGBA = readonly [number, number, number, number];

const BLACK: RGBA = [0, 0, 0, 1];
const cache = new Map<string, RGBA>();
let probe: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null | undefined;

/**
 * Converts a CSS colour (after `var()` resolution) to RGBA for the shaders. Hex, rgb()
 * and named colours are parsed directly; anything else (`oklch()`, `color()`, system
 * colours) is painted once on a 1×1 canvas and read back, so every colour the canvas
 * renderer understands works here too. Cached per string.
 */
export function toRGBA(color: string): RGBA {
  const hit = cache.get(color);
  if (hit) return hit;
  let out: RGBA = BLACK;
  const parsed = parseColor(color);
  if (parsed) out = [parsed.r / 255, parsed.g / 255, parsed.b / 255, parsed.a];
  else {
    if (probe === undefined) probe = createProbe();
    if (probe) {
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = '#000';
      probe.fillStyle = color;
      probe.fillRect(0, 0, 1, 1);
      const d = probe.getImageData(0, 0, 1, 1).data;
      const a = (d[3] as number) / 255;
      // getImageData returns unpremultiplied bytes.
      out = [(d[0] as number) / 255, (d[1] as number) / 255, (d[2] as number) / 255, a];
    }
  }
  if (cache.size > 512) cache.clear();
  cache.set(color, out);
  return out;
}

function createProbe() {
  try {
    if (typeof OffscreenCanvas !== 'undefined')
      return new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
    if (typeof document !== 'undefined')
      return document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  } catch {
    // no 2D canvas: unknown colours are drawn black
  }
  return null;
}
