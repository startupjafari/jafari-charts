import { describe, expect, it } from 'vitest';
import type { LinearScale } from '../scales/linear';
import type { LineMark, Mark, RectMark } from '../scene/marks';
import {
  buildCartesianModel,
  cartesianDomains,
  type CartesianSeriesSpec,
  type CartesianSpec,
} from './cartesian';

const f = (...v: number[]) => Float64Array.from(v);
const series = (
  id: string,
  values: Float64Array,
  extra: Partial<CartesianSeriesSpec> = {},
): CartesianSeriesSpec => ({
  id,
  label: id,
  color: `var(--${id})`,
  type: 'bar',
  values,
  ...extra,
});
const base = (s: CartesianSeriesSpec[], extra: Partial<CartesianSpec> = {}): CartesianSpec => ({
  width: 600,
  height: 300,
  x: { type: 'category', values: new Float64Array(0), labels: ['A', 'B', 'C'] },
  series: s,
  ...extra,
});
const rects = (marks: Mark[]) => marks.filter((m): m is RectMark => m.type === 'rect');

describe('cartesian model: bars', () => {
  it('draws one bar per value with rounded data ends only', () => {
    const m = buildCartesianModel(base([series('a', f(10, -5, 20))]));
    const r = rects(m.marks);
    expect(r).toHaveLength(3);
    expect(r[0]!.radius).toEqual([4, 4, 0, 0]);
    expect(r[1]!.radius).toEqual([0, 0, 4, 4]); // negative bar rounds at the bottom
    // All bars grow from the zero baseline.
    const zero = m.frame.y.kind === 'linear' ? m.frame.y.map(0) : NaN;
    expect(r[0]!.y + r[0]!.height).toBeCloseTo(zero);
    expect(r[1]!.y).toBeCloseTo(zero);
    expect(r[0]!.width).toBeLessThanOrEqual(24);
  });

  it('groups series side by side with a 2px gap', () => {
    const m = buildCartesianModel(base([series('a', f(1, 2, 3)), series('b', f(3, 2, 1))]));
    const r = rects(m.marks);
    const a0 = r.find((x) => x.series === 0 && x.index === 0)!;
    const b0 = r.find((x) => x.series === 1 && x.index === 0)!;
    expect(b0.x - (a0.x + a0.width)).toBeCloseTo(2);
  });

  it('stacks with surface gaps and rounds only the outer segment', () => {
    const m = buildCartesianModel(
      base([
        series('a', f(10, 10, 10), { stack: 's' }),
        series('b', f(10, 10, 10), { stack: 's' }),
      ]),
    );
    const r = rects(m.marks);
    const a = r.find((x) => x.series === 0 && x.index === 0)!;
    const b = r.find((x) => x.series === 1 && x.index === 0)!;
    expect(a.x).toBe(b.x); // same slot
    expect(a.radius).toEqual([0, 0, 0, 0]);
    expect(b.radius).toEqual([4, 4, 0, 0]);
    expect(a.y - (b.y + b.height)).toBeCloseTo(2); // the gap
  });

  it('keeps diverging stacks apart for mixed signs', () => {
    const m = buildCartesianModel(
      base([series('a', f(10, 0, 0), { stack: 's' }), series('b', f(-5, 0, 0), { stack: 's' })]),
    );
    const [a, b] = [m.hi[0]![0], m.lo[1]![0]];
    expect(a).toBe(10);
    expect(b).toBe(-5);
  });

  it('percent stacking normalises to 0..1 with a percent axis', () => {
    const m = buildCartesianModel(
      base([series('a', f(1, 3, 0), { stack: 's' }), series('b', f(3, 1, 0), { stack: 's' })], {
        stackOffset: 'expand',
      }),
    );
    expect(m.hi[1]![0]).toBeCloseTo(1);
    expect(m.frame.yTicks.at(-1)!.label).toBe('100%');
  });

  it('collapses hidden series and handles horizontal layout', () => {
    const m = buildCartesianModel(
      base([series('a', f(1, 2, 3)), series('b', f(3, 2, 1), { visible: false })], {
        orientation: 'horizontal',
        barLabels: true,
      }),
    );
    const r = rects(m.marks);
    expect(r.every((x) => x.series === 0)).toBe(true);
    expect(r[0]!.radius).toEqual([0, 4, 4, 0]);
    expect(r[0]!.y).toBeLessThan(r[1]!.y); // first category on top
    expect(m.labels).toHaveLength(3);
  });

  it('hit tests bands and items', () => {
    const m = buildCartesianModel(base([series('a', f(5, 5, 5)), series('b', f(5, 5, 5))]));
    const b1 = m.barRect(1, 2)!;
    expect(m.hitTest(b1.x + 1, b1.y + 1, 'shared')).toEqual({ position: 2, series: -1 });
    expect(m.hitTest(b1.x + 1, b1.y + 1, 'item')).toEqual({ position: 2, series: 1 });
    expect(m.hitTest(-100, -100)).toBeNull();
    expect(m.bandRect(0)!.width).toBeGreaterThan(0);
  });

  it('draws bars on a log scale from the bottom of the axis', () => {
    const m = buildCartesianModel(base([series('a', f(10, 100, 1000))], { y: { scale: 'log' } }));
    const r = rects(m.marks);
    expect(r).toHaveLength(3);
    expect(r[0]!.y + r[0]!.height).toBeCloseTo(m.frame.plot.y + m.frame.plot.height);
    expect(r[2]!.height).toBeGreaterThan(r[0]!.height);
  });

  it('copes with empty, all-zero and all-missing data', () => {
    expect(
      buildCartesianModel(
        base([series('a', f())], { x: { type: 'category', values: f(), labels: [] } }),
      ).marks,
    ).toEqual([]);
    const zeros = buildCartesianModel(base([series('a', f(0, 0, 0))]));
    expect(rects(zeros.marks).every((r) => r.height === 0)).toBe(true);
    const missing = buildCartesianModel(base([series('a', f(NaN, NaN, NaN))]));
    expect(missing.marks).toEqual([]);
  });

  it('draws whiskers behind floating bars and includes them in the domain', () => {
    // Candlesticks: bodies 10–12, 11–11 (doji), 9–13; wicks 8–14, 10–12, 5–20.
    const m = buildCartesianModel(
      base(
        [
          series('ohlc', f(12, 11, 13), {
            base: f(10, 11, 9),
            whiskers: { low: f(8, 10, 5), high: f(14, 12, 20) },
            colors: ['green', 'red', 'green'],
          }),
        ],
        { y: { includeZero: false } },
      ),
    );
    const y = m.frame.y as LinearScale;
    expect(y.domain[0]).toBeLessThanOrEqual(5);
    expect(y.domain[1]).toBeGreaterThanOrEqual(20);
    const rules = m.marks.filter((k) => k.type === 'rule');
    expect(rules).toHaveLength(3);
    // All whiskers come before the bars (drawn behind them).
    const firstRect = m.marks.findIndex((k) => k.type === 'rect');
    expect(m.marks.slice(0, firstRect).every((k) => k.type === 'rule')).toBe(true);
    const r = rects(m.marks);
    const w = rules[2]!;
    expect(w.type === 'rule' && w.x1).toBeCloseTo(r[2]!.x + r[2]!.width / 2, 0);
    expect(w.type === 'rule' && Math.min(w.y1, w.y2)).toBeCloseTo(y.map(20));
    expect(w.stroke).toBe('green');
    // A body of zero length is still 1px tall.
    expect(r[1]!.height).toBeCloseTo(1);
  });
});

describe('cartesian model: lines and areas', () => {
  const time = (n: number) =>
    Float64Array.from({ length: n }, (_, i) => Date.UTC(2025, 0, 1) + i * 864e5);

  it('produces a continuous line with a gap and marks isolated points', () => {
    const m = buildCartesianModel({
      width: 500,
      height: 200,
      x: { type: 'time', values: time(5), labels: [], utc: true },
      series: [series('a', f(1, 2, NaN, 4, NaN), { type: 'line' })],
    });
    const line = m.marks.find((x) => x.type === 'line');
    expect(line).toBeDefined();
    const dots = m.marks.find((x) => x.type === 'symbol');
    expect(dots && dots.type === 'symbol' ? Array.from(dots.indices ?? []) : []).toEqual([3]);
    expect(m.band).toBe(false);
  });

  it('downsamples large series to about two points per pixel', () => {
    const n = 100_000;
    const m = buildCartesianModel({
      width: 500,
      height: 200,
      x: { type: 'number', values: Float64Array.from({ length: n }, (_, i) => i), labels: [] },
      series: [
        series(
          'a',
          Float64Array.from({ length: n }, (_, i) => Math.sin(i / 1000)),
          { type: 'line' },
        ),
      ],
    });
    const line = m.marks.find((x) => x.type === 'line');
    expect(line && line.type === 'line' ? line.xs.length : 0).toBeLessThanOrEqual(1000);
    // Hit testing still resolves exact source positions.
    const hit = m.hitTest(m.frame.plot.x + m.frame.plot.width / 2, 100);
    expect(hit!.position).toBeGreaterThan(40_000);
    expect(hit!.position).toBeLessThan(60_000);
  });

  it('restricts work to the zoomed domain', () => {
    const n = 1000;
    const m = buildCartesianModel({
      width: 500,
      height: 200,
      x: {
        type: 'number',
        values: Float64Array.from({ length: n }, (_, i) => i),
        labels: [],
        domain: [100, 200],
      },
      series: [
        series(
          'a',
          Float64Array.from({ length: n }, (_, i) => i),
          { type: 'line' },
        ),
      ],
    });
    expect(m.visible).toEqual([99, 201]);
    expect(m.hitTest(m.frame.plot.x, 100)!.position).toBe(100);
  });

  it('stacks areas on a shared baseline with gradient fills', () => {
    const m = buildCartesianModel({
      width: 500,
      height: 200,
      x: { type: 'category', values: f(), labels: ['a', 'b'] },
      series: [
        series('a', f(1, 2), { type: 'area', stack: 's' }),
        series('b', f(1, 1), { type: 'area', stack: 's' }),
      ],
    });
    const areas = m.marks.filter((x) => x.type === 'area');
    expect(areas).toHaveLength(2);
    const top = areas[1]!;
    expect(top.type === 'area' && typeof top.y0s !== 'number').toBe(true);
    expect(top.type === 'area' && typeof top.fill === 'object').toBe(true);
    expect(m.hi[1]![1]).toBe(3);
  });

  it('places line points at band centres on category axes', () => {
    const m = buildCartesianModel(base([series('a', f(1, 2, 3), { type: 'line' })]));
    const p = m.point(0, 1)!;
    expect(p.x).toBeCloseTo(m.position(1));
    expect(m.hitTest(p.x, p.y, 'item')).toEqual({ position: 1, series: 0 });
  });
});

describe('cartesian model: category window (x.range)', () => {
  const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
  const values = f(1, 2, 3, 4, 5, 60);
  const windowed = (range?: readonly [number, number], extra: Partial<CartesianSpec> = {}) =>
    buildCartesianModel(
      base([series('a', values)], {
        x: {
          type: 'category',
          values: new Float64Array(0),
          labels,
          ...(range ? { range } : {}),
        },
        ...extra,
      }),
    );

  it('lays out only the window, filling the plot', () => {
    const full = windowed();
    const m = windowed([1, 3]);
    expect(m.visible).toEqual([1, 3]);
    expect(m.length).toBe(6);
    const r = rects(m.marks);
    expect(r.map((x) => x.index)).toEqual([1, 2, 3]);
    expect(m.frame.xTicks.map((t) => t.label)).toEqual(['Feb', 'Mar', 'Apr']);
    // Three bands share the plot: about twice as wide as six.
    const step = (mm: typeof m) => (mm.frame.x as { step: number }).step / mm.frame.plot.width;
    expect(step(m) / step(full)).toBeCloseTo(2, 1);
    // The value axis fits the visible values (60 is outside the window).
    expect((m.frame.y as { domain: readonly number[] }).domain[1]).toBeLessThan(10);
  });

  it('positions, band rectangles and hit testing use full-data positions', () => {
    const m = windowed([2, 4]);
    const p = m.position(3);
    expect(p).toBeGreaterThan(m.frame.plot.x);
    expect(m.indexAt(p)).toBe(3);
    expect(m.hitTest(p, m.frame.plot.y + 10)).toEqual({ position: 3, series: -1 });
    expect(m.bandRect(0)).toBeNull();
    expect(m.bandRect(2)!.x).toBeCloseTo(m.frame.plot.x, 0);
    // Pixels left of the window resolve to its first category.
    expect(m.indexAt(m.frame.plot.x - 50)).toBe(2);
    expect((m.frame.x as { offset?: number }).offset).toBe(2);
  });

  it('clamps and orders the range, and ignores it on continuous axes', () => {
    expect(windowed([4, 9]).visible).toEqual([4, 5]);
    expect(windowed([3, 1]).visible).toEqual([1, 3]);
    const line = buildCartesianModel({
      width: 600,
      height: 300,
      x: { type: 'number', values: f(0, 1, 2, 3), labels: [], range: [1, 2] },
      series: [series('a', f(1, 2, 3, 4), { type: 'line' })],
    });
    expect(line.visible).toEqual([0, 3]);
  });

  it('windows horizontal bars along y', () => {
    const m = windowed([0, 1], { orientation: 'horizontal' });
    expect(m.frame.yTicks.map((t) => t.label)).toEqual(['Jan', 'Feb']);
    const r = rects(m.marks);
    expect(r).toHaveLength(2);
    expect(m.indexAt(m.position(1))).toBe(1);
  });
});

describe('cartesian model: animated view', () => {
  const lines = (extra: Partial<CartesianSpec> = {}): CartesianSpec => ({
    width: 600,
    height: 300,
    x: { type: 'number', values: f(0, 1, 2, 3, 4), labels: [] },
    series: [
      series('a', f(10, 40, 20, 80, 50), { type: 'line' }),
      series('b', f(5, 300, 10, 20, 30), { type: 'line', visible: false }),
    ],
    ...extra,
  });
  const lineOf = (marks: Mark[], s: number) =>
    marks.find((m): m is LineMark => m.type === 'line' && m.series === s);

  it('settles on the same domains it reports to animate towards', () => {
    const spec = lines();
    const m = buildCartesianModel(spec);
    expect(cartesianDomains(spec)).toEqual(m.domains);
    expect(m.domains.y).toEqual(m.frame.y.domain);
    // The hidden series does not count.
    expect(m.domains.y[1]).toBeLessThan(300);
  });

  it('draws a view domain but keeps the settled ticks, labels and margins', () => {
    const settled = buildCartesianModel(lines());
    const [lo, hi] = settled.domains.y;
    const moving = buildCartesianModel(lines({ view: { y: [lo, hi * 2] } }));
    expect(moving.domains).toEqual(settled.domains);
    expect(moving.frame.y.domain).toEqual([lo, hi * 2]);
    expect(moving.frame.plot).toEqual(settled.frame.plot);
    expect(moving.frame.yTicks.map((t) => t.label)).toEqual(
      settled.frame.yTicks.map((t) => t.label),
    );
    // Tick positions and marks follow the drawn scale: the top tick sits half-way up.
    const top = moving.frame.yTicks.at(-1)!;
    const y = moving.frame.y as LinearScale;
    expect(top.position).toBeCloseTo(y.map(top.value));
    expect(lineOf(moving.marks, 0)!.ys[3]).toBeCloseTo(y.map(80));
  });

  it('draws the view x domain, but settles y on the zoomed x domain', () => {
    const zoomed = lines({
      x: { type: 'number', values: f(0, 1, 2, 3, 4), labels: [], domain: [0, 1] },
    });
    const settled = buildCartesianModel(zoomed);
    const moving = buildCartesianModel({ ...zoomed, view: { x: [0, 4] } });
    expect(moving.domains).toEqual(settled.domains);
    expect(moving.frame.x.domain).toEqual([0, 4]);
    expect(moving.visible).toEqual([0, 4]);
    expect(settled.visible).toEqual([0, 2]);
  });

  it('fades a series being hidden without counting it', () => {
    const m = buildCartesianModel(
      lines({
        series: [
          series('a', f(10, 40, 20, 80, 50), { type: 'line' }),
          series('b', f(5, 300, 10, 20, 30), { type: 'line', visible: false, presence: 0.4 }),
        ],
      }),
    );
    expect(lineOf(m.marks, 1)?.opacity).toBe(0.4);
    expect(lineOf(m.marks, 0)?.opacity).toBeUndefined();
    expect(m.domains.y[1]).toBeLessThan(300);
    const p = m.point(0, 1)!;
    expect(m.hitTest(p.x, p.y, 'item')?.series).toBe(0);
  });

  it('narrows the bar slot of a series being hidden and keeps the others centred', () => {
    const bars = (presence: number | undefined, visible = false) =>
      buildCartesianModel(
        base([
          series('a', f(10, 20, 30)),
          series('b', f(30, 20, 10), { visible, ...(presence === undefined ? {} : { presence }) }),
        ]),
      );
    const at = (m: ReturnType<typeof bars>, s: number) =>
      rects(m.marks).find((r) => r.series === s && r.index === 0);
    const shown = bars(undefined, true);
    const half = bars(0.5);
    const gone = bars(undefined);
    const full = at(shown, 0)!.width;
    expect(at(half, 1)!.width).toBeCloseTo(at(half, 0)!.width / 2);
    expect(at(half, 1)!.opacity).toBe(0.5);
    expect(at(gone, 1)).toBeUndefined();
    // The remaining bar slides from its slot towards the centre of the band.
    const centre = (r: RectMark) => r.x + r.width / 2;
    const band = gone.bandRect(0)!;
    expect(centre(at(gone, 0)!)).toBeCloseTo(band.x + band.width / 2);
    expect(centre(at(half, 0)!)).toBeGreaterThan(centre(at(shown, 0)!));
    expect(centre(at(half, 0)!)).toBeLessThan(centre(at(gone, 0)!));
    expect(full).toBeGreaterThan(0);
    // No hit testing or labels for the series being hidden.
    expect(half.barRect(1, 0)).toBeNull();
  });

  it('collapses the stack layer of a series being hidden', () => {
    const m = buildCartesianModel(
      base([
        series('a', f(10, 10, 10), { stack: 's', visible: false, presence: 0.5 }),
        series('b', f(10, 10, 10), { stack: 's' }),
      ]),
    );
    expect(m.lo[1]![0]).toBeCloseTo(5);
    expect(m.hi[1]![0]).toBeCloseTo(15);
    // The settled domain already leaves the hidden layer out.
    expect(m.domains.y[1]).toBeLessThan(20);
  });
});

describe('cartesian model: large data', () => {
  const n = 200_000;
  const xs = Float64Array.from({ length: n }, (_, i) => i);
  const wave = () => Float64Array.from({ length: n }, (_, i) => Math.sin(i / 997) * 10);
  const lineOf = (m: ReturnType<typeof buildCartesianModel>) =>
    m.marks.find((x): x is LineMark => x.type === 'line') as LineMark;
  const spec = (s: CartesianSeriesSpec[], extra: Partial<CartesianSpec> = {}): CartesianSpec => ({
    width: 800,
    height: 300,
    x: { type: 'number', values: xs, labels: [] },
    series: s,
    ...extra,
  });

  it('keeps a one-point spike and every gap of a zoomed window', () => {
    const ys = wave();
    ys[123_457] = 500;
    for (let i = 130_000; i < 130_100; i++) ys[i] = Number.NaN;
    const m = buildCartesianModel(
      spec([series('a', ys, { type: 'line' })], {
        x: { type: 'number', values: xs, labels: [], domain: [100_000, 160_000] },
      }),
    );
    const line = lineOf(m);
    expect(line.xs.length).toBeLessThanOrEqual(2 * m.frame.plot.width + 1);
    const y = m.frame.y as LinearScale;
    // The spike is the top of the drawn line, and the gap breaks it.
    expect(Math.min(...Array.from(line.ys).filter(Number.isFinite))).toBeCloseTo(y.map(500), 6);
    expect(Array.from(line.ys).some((v) => Number.isNaN(v))).toBe(true);
    expect(m.domains.y[1]).toBeGreaterThanOrEqual(500);
  });

  it('min-max keeps both extremes of the visible window', () => {
    const ys = wave();
    ys[50_000] = -400;
    ys[60_000] = 300;
    const m = buildCartesianModel(
      spec([series('a', ys, { type: 'line' })], { downsample: { method: 'minmax' } }),
    );
    const y = m.frame.y as LinearScale;
    const drawn = Array.from(lineOf(m).ys);
    expect(Math.max(...drawn)).toBeCloseTo(y.map(-400), 6);
    expect(Math.min(...drawn)).toBeCloseTo(y.map(300), 6);
  });

  it('reuses stacks and domains across frames, and follows new axis options', () => {
    const s = [
      series('a', wave(), { type: 'area', stack: 's' }),
      series('b', wave(), { type: 'area', stack: 's' }),
    ];
    const first = buildCartesianModel(spec(s));
    const frame = buildCartesianModel(spec(s, { view: { y: [-50, 50] } }));
    expect(frame.hi[1]).toBe(first.hi[1]);
    expect(frame.domains).toBe(first.domains);
    expect(Array.from(lineOf(frame).xs)).toEqual(Array.from(lineOf(first).xs));
    const fixed = cartesianDomains(spec(s, { y: { min: -100, max: 100 } }));
    expect(fixed.y).toEqual([-100, 100]);
    // Unstacked series have no lower-bound column to allocate.
    const plain = buildCartesianModel(spec([series('c', wave(), { type: 'line' })]));
    expect(plain.lo[0]).toHaveLength(0);
    expect(first.lo[1]).toHaveLength(n);
  });

  it('draws the same line for an unchanged window whatever the cache holds', () => {
    const ys = wave();
    const s = [series('a', ys, { type: 'line' })];
    const at = (domain: [number, number]) =>
      Array.from(
        lineOf(
          buildCartesianModel(spec(s, { x: { type: 'number', values: xs, labels: [], domain } })),
        ).ys,
      );
    const a = at([10_000, 90_000]);
    at([20_000, 100_000]);
    expect(at([10_000, 90_000])).toEqual(a);
  });
});
