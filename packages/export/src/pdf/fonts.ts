/**
 * Text support of the standard PDF fonts (Helvetica, Helvetica-Bold) with WinAnsiEncoding:
 * no font file is embedded, so the PDF stays small and every viewer has the font.
 */

/** Unicode → WinAnsi byte for the 0x80–0x9F block (the rest of Latin-1 maps to itself). */
const WIN_ANSI_EXTRA: Record<number, number> = {
  0x20ac: 0x80,
  0x201a: 0x82,
  0x0192: 0x83,
  0x201e: 0x84,
  0x2026: 0x85,
  0x2020: 0x86,
  0x2021: 0x87,
  0x02c6: 0x88,
  0x2030: 0x89,
  0x0160: 0x8a,
  0x2039: 0x8b,
  0x0152: 0x8c,
  0x017d: 0x8e,
  0x2018: 0x91,
  0x2019: 0x92,
  0x201c: 0x93,
  0x201d: 0x94,
  0x2022: 0x95,
  0x2013: 0x96,
  0x2014: 0x97,
  0x02dc: 0x98,
  0x2122: 0x99,
  0x0161: 0x9a,
  0x203a: 0x9b,
  0x0153: 0x9c,
  0x017e: 0x9e,
  0x0178: 0x9f,
};

/** Characters with a visually equivalent WinAnsi stand-in (number formatting uses them). */
const SUBSTITUTE: Record<number, number> = {
  0x2212: 0x2d, // minus sign → hyphen-minus
  0x2009: 0x20, // thin space
  0x200a: 0x20, // hair space
  0x202f: 0xa0, // narrow no-break space (fr/ru digit groups) → no-break space
  0x2007: 0xa0, // figure space
  0x2011: 0x2d, // non-breaking hyphen
};

/** WinAnsi byte of a code point, or -1 when the standard fonts have no glyph for it. */
export function winAnsiByte(cp: number): number {
  if (cp >= 0x20 && cp <= 0x7e) return cp;
  if (cp >= 0xa0 && cp <= 0xff) return cp;
  return WIN_ANSI_EXTRA[cp] ?? SUBSTITUTE[cp] ?? -1;
}

/** True when every character of `text` can be written with the standard fonts. */
export function isWinAnsi(text: string): boolean {
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp === 0x0a || cp === 0x09) continue;
    if (winAnsiByte(cp) < 0) return false;
  }
  return true;
}

/** WinAnsi bytes of `text`; characters without a glyph become "?". */
export function encodeWinAnsi(text: string): number[] {
  const out: number[] = [];
  for (const ch of text) {
    const b = winAnsiByte(ch.codePointAt(0) ?? 0);
    out.push(b < 0 ? 0x3f : b);
  }
  return out;
}

/** Helvetica advance widths (1/1000 em) for 0x20–0x7E, from the standard AFM. */
// prettier-ignore
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

/** Helvetica-Bold advance widths (1/1000 em) for 0x20–0x7E, from the standard AFM. */
// prettier-ignore
const HELVETICA_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
  611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

/** Width of the WinAnsi-encoded text, in units of the font size. */
export function textWidth(bytes: readonly number[], bold: boolean): number {
  const table = bold ? HELVETICA_BOLD : HELVETICA;
  let w = 0;
  for (const b of bytes) {
    if (b >= 0x20 && b <= 0x7e) w += table[b - 0x20] ?? 556;
    else if (b === 0xa0) w += 278;
    else if (b === 0x85 || b === 0x97 || b === 0x89) w += 1000;
    else if (b >= 0x91 && b <= 0x94) w += bold ? 278 : 222;
    else if (b === 0x95) w += 350;
    else w += 556;
  }
  return w / 1000;
}
