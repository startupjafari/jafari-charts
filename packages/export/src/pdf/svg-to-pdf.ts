import { parseColor, type Rgba } from './color';
import { encodeWinAnsi, isWinAnsi, textWidth } from './fonts';
import {
  ellipseSegments,
  multiply,
  parsePath,
  parseTransform,
  rectSegments,
  type Matrix,
  type Segment,
} from './geometry';
import { num, pdfString, type PdfImage, type PdfWriter } from './writer';

/** Font of a text element, as the SVG gives it. */
export interface TextFont {
  family: string;
  /** Size, px (user units). */
  size: number;
  /** Numeric weight (400 regular, 700 bold). */
  weight: number;
  /** CSS colour of the text. */
  color: string;
}

/** A text rendered to pixels; sizes in user units (px). */
export interface RasterText {
  image: PdfImage;
  width: number;
  height: number;
  /** Distance from the top of the image to the baseline. */
  baseline: number;
}

/** Options of `svgToPdf`. */
export interface SvgToPdfOptions {
  writer: PdfWriter;
  /**
   * Draws a text the standard PDF fonts cannot show (Cyrillic, CJK…) as an image. Without
   * it such characters print as "?".
   */
  rasterText?: (text: string, font: TextFont) => RasterText | null;
  /** Decoded pixels of `<image>` elements, by `href`. */
  images?: ReadonlyMap<string, PdfImage>;
  /** Resolves colours `parseColor` does not understand (e.g. `oklch()` through a canvas). */
  resolveColor?: (css: string) => Rgba | null;
}

/** Inherited presentation properties while walking the tree. */
interface Style {
  fill: string;
  stroke: string;
  strokeWidth: number;
  fillOpacity: number;
  strokeOpacity: number;
  dash: string;
  cap: string;
  join: string;
  paintOrder: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  anchor: string;
  baseline: string;
  visible: boolean;
  /** Product of `opacity` of the element and its ancestors. */
  opacity: number;
}

const ROOT_STYLE: Style = {
  fill: 'black',
  stroke: 'none',
  strokeWidth: 1,
  fillOpacity: 1,
  strokeOpacity: 1,
  dash: 'none',
  cap: 'butt',
  join: 'miter',
  paintOrder: 'normal',
  fontFamily: 'sans-serif',
  fontSize: 16,
  fontWeight: 400,
  anchor: 'start',
  baseline: 'auto',
  visible: true,
  opacity: 1,
};

const SKIP = new Set([
  'defs',
  'clippath',
  'lineargradient',
  'radialgradient',
  'mask',
  'pattern',
  'marker',
  'symbol',
  'style',
  'title',
  'desc',
  'metadata',
  'foreignobject',
  'script',
]);

function declarations(el: Element): Map<string, string> {
  const out = new Map<string, string>();
  const style = el.getAttribute('style');
  if (!style) return out;
  for (const part of style.split(';')) {
    const i = part.indexOf(':');
    if (i > 0) out.set(part.slice(0, i).trim().toLowerCase(), part.slice(i + 1).trim());
  }
  return out;
}

const px = (v: string | null | undefined, fallback: number): number => {
  if (v === null || v === undefined || v === '') return fallback;
  const n = Number.parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
};

const attr = (el: Element, name: string, fallback = 0) => px(el.getAttribute(name), fallback);

/** Size of the root viewport, for percentage lengths. */
function viewport(svg: Element): [number, number] {
  const box = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
  if (box.length === 4 && box.every(Number.isFinite)) return [box[2] as number, box[3] as number];
  return [attr(svg, 'width', 0), attr(svg, 'height', 0)];
}

function weightOf(v: string): number {
  if (v === 'bold' || v === 'bolder') return 700;
  if (v === 'normal' || v === 'lighter') return 400;
  return px(v, 400);
}

function resolveStyle(el: Element, parent: Style): Style {
  const css = declarations(el);
  const get = (name: string) => css.get(name) ?? el.getAttribute(name) ?? undefined;
  const s: Style = { ...parent, opacity: parent.opacity };
  const fill = get('fill');
  if (fill) s.fill = fill;
  const stroke = get('stroke');
  if (stroke) s.stroke = stroke;
  s.strokeWidth = px(get('stroke-width'), s.strokeWidth);
  s.fillOpacity = px(get('fill-opacity'), s.fillOpacity);
  s.strokeOpacity = px(get('stroke-opacity'), s.strokeOpacity);
  s.dash = get('stroke-dasharray') ?? s.dash;
  s.cap = get('stroke-linecap') ?? s.cap;
  s.join = get('stroke-linejoin') ?? s.join;
  s.paintOrder = get('paint-order') ?? s.paintOrder;
  s.fontFamily = get('font-family') ?? s.fontFamily;
  s.fontSize = px(get('font-size'), s.fontSize);
  const weight = get('font-weight');
  if (weight) s.fontWeight = weightOf(weight);
  s.anchor = get('text-anchor') ?? s.anchor;
  s.baseline = get('dominant-baseline') ?? s.baseline;
  const visibility = get('visibility');
  if (visibility) s.visible = visibility !== 'hidden' && visibility !== 'collapse';
  s.opacity = parent.opacity * px(get('opacity'), 1);
  return s;
}

/** Converts an SVG document (as `chartToSvg` writes it) into PDF content operators. */
export function svgToPdf(svg: Element, options: SvgToPdfOptions): string {
  const { writer } = options;
  const ops: string[] = [];
  const view = viewport(svg);
  let ids: Map<string, Element> | null = null;
  const byId = (ref: string | null | undefined): Element | null => {
    const id = /url\(\s*["']?#([^"')]+)["']?\s*\)/.exec(ref ?? '')?.[1];
    if (!id) return null;
    if (!ids) {
      ids = new Map();
      for (const e of Array.from(svg.getElementsByTagName('*'))) {
        const key = e.getAttribute('id');
        if (key && !ids.has(key)) ids.set(key, e);
      }
    }
    return ids.get(id) ?? null;
  };

  /** Colour and alpha of a paint (a gradient becomes its average stop). */
  const paint = (value: string): Rgba | null => {
    const v = value.trim();
    if (!v || v === 'none') return null;
    if (v.startsWith('url(')) {
      const grad = byId(v);
      const stops = grad ? Array.from(grad.getElementsByTagName('stop')) : [];
      const colors = stops
        .map((stop) => {
          const css = declarations(stop);
          const c = paint(css.get('stop-color') ?? stop.getAttribute('stop-color') ?? 'black');
          const o = px(css.get('stop-opacity') ?? stop.getAttribute('stop-opacity'), 1);
          return c ? { ...c, a: c.a * o } : null;
        })
        .filter((c): c is Rgba => c !== null);
      if (!colors.length) return null;
      const avg = (k: keyof Rgba) => colors.reduce((sum, c) => sum + c[k], 0) / colors.length;
      return { r: avg('r'), g: avg('g'), b: avg('b'), a: avg('a') };
    }
    return parseColor(v) ?? options.resolveColor?.(v) ?? null;
  };

  const rgb = (c: Rgba) => `${num(c.r)} ${num(c.g)} ${num(c.b)}`;

  /** Sets colours, alpha and stroke parameters; returns which paints apply. */
  const setPaint = (s: Style): { fill: boolean; stroke: boolean } | null => {
    const fill = paint(s.fill);
    const stroke = s.strokeWidth > 0 ? paint(s.stroke) : null;
    const fa = fill ? fill.a * s.fillOpacity * s.opacity : 0;
    const sa = stroke ? stroke.a * s.strokeOpacity * s.opacity : 0;
    if (fa <= 0.001 && sa <= 0.001) return null;
    if (fill) ops.push(`${rgb(fill)} rg`);
    if (stroke) {
      ops.push(`${rgb(stroke)} RG`, `${num(s.strokeWidth)} w`);
      ops.push(`${s.cap === 'round' ? 1 : s.cap === 'square' ? 2 : 0} J`);
      ops.push(`${s.join === 'round' ? 1 : s.join === 'bevel' ? 2 : 0} j`);
      const dash = s.dash === 'none' ? [] : s.dash.split(/[\s,]+/).map((d) => px(d, 0));
      ops.push(
        dash.length && dash.some((d) => d > 0) ? `[${dash.map(num).join(' ')}] 0 d` : '[] 0 d',
      );
    }
    const ca = fill ? Math.min(1, fa) : 1;
    const CA = stroke ? Math.min(1, sa) : 1;
    if (ca < 0.999 || CA < 0.999) ops.push(`/${writer.alpha(ca, CA)} gs`);
    return { fill: fa > 0.001, stroke: sa > 0.001 };
  };

  const pathOps = (segments: readonly Segment[]) => {
    for (const seg of segments) {
      if (seg[0] === 'M') ops.push(`${num(seg[1])} ${num(seg[2])} m`);
      else if (seg[0] === 'L') ops.push(`${num(seg[1])} ${num(seg[2])} l`);
      else if (seg[0] === 'C')
        ops.push(
          `${num(seg[1])} ${num(seg[2])} ${num(seg[3])} ${num(seg[4])} ${num(seg[5])} ${num(seg[6])} c`,
        );
      else ops.push('h');
    }
  };

  const shape = (segments: readonly Segment[], s: Style) => {
    if (!segments.length || !s.visible) return;
    ops.push('q');
    const p = setPaint(s);
    if (p) {
      pathOps(segments);
      ops.push(p.fill && p.stroke ? 'B' : p.fill ? 'f' : 'S');
    }
    ops.push('Q');
  };

  const text = (el: Element, s: Style) => {
    // Chunks: a tspan with its own x/y starts a new anchored chunk.
    interface Run {
      text: string;
      style: Style;
    }
    interface Chunk {
      x: number;
      y: number;
      runs: Run[];
      anchor: string;
      baseline: string;
    }
    const chunks: Chunk[] = [];
    let cx = attr(el, 'x') + attr(el, 'dx');
    let cy = attr(el, 'y') + attr(el, 'dy');
    let current: Chunk = { x: cx, y: cy, runs: [], anchor: s.anchor, baseline: s.baseline };
    chunks.push(current);
    const walk = (node: Element, style: Style) => {
      for (const child of Array.from(node.childNodes)) {
        if (child.nodeType === 3) {
          const t = (child.textContent ?? '').replace(/\s+/g, ' ');
          if (t) current.runs.push({ text: t, style });
        } else if (child.nodeType === 1) {
          const c = child as Element;
          if (c.localName.toLowerCase() !== 'tspan') continue;
          const cs = resolveStyle(c, style);
          const hasX = c.hasAttribute('x');
          const hasY = c.hasAttribute('y');
          if (hasX || hasY || c.hasAttribute('dy') || c.hasAttribute('dx')) {
            const w = width(current);
            cx = hasX ? attr(c, 'x') : current.x + w;
            cy = hasY ? attr(c, 'y') : current.y;
            cx += attr(c, 'dx');
            cy += attr(c, 'dy');
            current = { x: cx, y: cy, runs: [], anchor: cs.anchor, baseline: cs.baseline };
            chunks.push(current);
          }
          walk(c, cs);
        }
      }
    };
    const width = (chunk: Chunk) =>
      chunk.runs.reduce(
        (w, r) =>
          w + textWidth(encodeWinAnsi(r.text), r.style.fontWeight >= 600) * r.style.fontSize,
        0,
      );
    walk(el, s);

    for (const chunk of chunks) {
      const content = chunk.runs.map((r) => r.text).join('');
      if (!content.trim()) continue;
      const first = (chunk.runs[0] as Run).style;
      if (!first.visible) continue;
      const size = first.fontSize;
      let y = chunk.y;
      const b = chunk.baseline;
      if (b === 'central' || b === 'middle') y += size * 0.35;
      else if (b === 'hanging' || b === 'text-before-edge') y += size * 0.8;
      else if (b === 'text-after-edge' || b === 'ideographic') y -= size * 0.2;
      const shift = (w: number) =>
        chunk.anchor === 'middle' ? w / 2 : chunk.anchor === 'end' ? w : 0;

      if (!isWinAnsi(content) && options.rasterText) {
        const raster = options.rasterText(content, {
          family: first.fontFamily,
          size,
          weight: first.fontWeight,
          color: first.fill,
        });
        if (raster) {
          const left = chunk.x - shift(raster.width);
          const top = y - raster.baseline;
          const name = writer.image(raster.image);
          ops.push('q');
          if (first.opacity < 0.999) ops.push(`/${writer.alpha(first.opacity, first.opacity)} gs`);
          ops.push(
            `${num(raster.width)} 0 0 ${num(-raster.height)} ${num(left)} ${num(top + raster.height)} cm`,
            `/${name} Do`,
            'Q',
          );
          continue;
        }
      }

      let x = chunk.x - shift(width(chunk));
      for (const run of chunk.runs) {
        const rs = run.style;
        const bytes = encodeWinAnsi(run.text);
        const bold = rs.fontWeight >= 600;
        const w = textWidth(bytes, bold) * rs.fontSize;
        ops.push('q');
        const p = setPaint(rs);
        if (p) {
          const font = writer.font(bold);
          const draw = (mode: number) =>
            ops.push(
              'BT',
              `/${font} ${num(rs.fontSize)} Tf`,
              `${mode} Tr`,
              `1 0 0 -1 ${num(x)} ${num(y)} Tm`,
              `${pdfString(bytes)} Tj`,
              'ET',
            );
          // Halo labels paint the stroke first (`paint-order: stroke`).
          if (p.stroke && p.fill && rs.paintOrder.startsWith('stroke')) {
            draw(1);
            draw(0);
          } else draw(p.fill && p.stroke ? 2 : p.stroke ? 1 : 0);
        }
        ops.push('Q');
        x += w;
      }
    }
  };

  const clip = (el: Element): boolean => {
    const ref = el.getAttribute('clip-path') ?? declarations(el).get('clip-path');
    const target = byId(ref);
    if (!target) return false;
    const rects = Array.from(target.children).filter((c) => c.localName.toLowerCase() === 'rect');
    if (!rects.length) return false;
    for (const r of rects)
      ops.push(
        `${num(attr(r, 'x'))} ${num(attr(r, 'y'))} ${num(attr(r, 'width'))} ${num(attr(r, 'height'))} re`,
      );
    ops.push('W n');
    return true;
  };

  const visit = (el: Element, parent: Style) => {
    const tag = el.localName.toLowerCase();
    if (SKIP.has(tag)) return;
    const css = declarations(el);
    if (css.get('display') === 'none' || el.getAttribute('display') === 'none') return;
    const s = resolveStyle(el, parent);
    if (s.opacity <= 0.001) return;
    const transform: Matrix = parseTransform(el.getAttribute('transform'));
    const isIdentity = transform.every((v, i) => v === [1, 0, 0, 1, 0, 0][i]);
    const nested = tag === 'svg' && el !== svg;
    const offset: Matrix = nested ? [1, 0, 0, 1, attr(el, 'x'), attr(el, 'y')] : [1, 0, 0, 1, 0, 0];
    const m = multiply(offset, transform);
    const wrap = !isIdentity || nested || el.hasAttribute('clip-path');
    if (wrap) {
      ops.push('q');
      if (m.some((v, i) => v !== [1, 0, 0, 1, 0, 0][i])) ops.push(`${m.map(num).join(' ')} cm`);
      clip(el);
    }
    switch (tag) {
      case 'svg':
      case 'g':
      case 'a':
      case 'switch':
        for (const child of Array.from(el.children)) visit(child, s);
        break;
      case 'path':
        shape(parsePath(el.getAttribute('d') ?? ''), s);
        break;
      case 'rect': {
        const pct = (name: string, size: number) => {
          const v = el.getAttribute(name) ?? '';
          return v.trim().endsWith('%') ? (px(v, 0) / 100) * size : attr(el, name);
        };
        const w = pct('width', view[0]);
        const h = pct('height', view[1]);
        if (w > 0 && h > 0) {
          const rx = el.hasAttribute('rx') ? attr(el, 'rx') : attr(el, 'ry');
          const ry = el.hasAttribute('ry') ? attr(el, 'ry') : rx;
          shape(rectSegments(attr(el, 'x'), attr(el, 'y'), w, h, rx, ry), s);
        }
        break;
      }
      case 'circle': {
        const r = attr(el, 'r');
        if (r > 0) shape(ellipseSegments(attr(el, 'cx'), attr(el, 'cy'), r, r), s);
        break;
      }
      case 'ellipse': {
        const rx = attr(el, 'rx');
        const ry = attr(el, 'ry');
        if (rx > 0 && ry > 0) shape(ellipseSegments(attr(el, 'cx'), attr(el, 'cy'), rx, ry), s);
        break;
      }
      case 'line':
        shape(
          [
            ['M', attr(el, 'x1'), attr(el, 'y1')],
            ['L', attr(el, 'x2'), attr(el, 'y2')],
          ],
          { ...s, fill: 'none' },
        );
        break;
      case 'polyline':
      case 'polygon': {
        const pts = (el.getAttribute('points') ?? '')
          .trim()
          .split(/[\s,]+/)
          .filter(Boolean)
          .map(Number);
        const segs: Segment[] = [];
        for (let i = 0; i + 1 < pts.length; i += 2)
          segs.push([i === 0 ? 'M' : 'L', pts[i] as number, pts[i + 1] as number]);
        if (tag === 'polygon' && segs.length) segs.push(['Z']);
        shape(segs, s);
        break;
      }
      case 'text':
        text(el, s);
        break;
      case 'image': {
        const href = el.getAttribute('href') ?? el.getAttribute('xlink:href') ?? '';
        const img = options.images?.get(href);
        const w = attr(el, 'width');
        const h = attr(el, 'height');
        if (img && w > 0 && h > 0 && s.visible) {
          const name = writer.image(img);
          ops.push('q');
          if (s.opacity < 0.999) ops.push(`/${writer.alpha(s.opacity, s.opacity)} gs`);
          ops.push(
            `${num(w)} 0 0 ${num(-h)} ${num(attr(el, 'x'))} ${num(attr(el, 'y') + h)} cm`,
            `/${name} Do`,
            'Q',
          );
        }
        break;
      }
    }
    if (wrap) ops.push('Q');
  };

  visit(svg, ROOT_STYLE);
  return ops.join('\n');
}
