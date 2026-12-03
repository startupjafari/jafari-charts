import { describe, expect, it } from 'vitest';
import type { TimeScale } from '../scales/time';
import type { LineMark, PolygonMark, RectMark, SymbolMark } from '../scene/marks';
import {
  buildTimelineModel,
  formatTimelineDuration,
  packTimelineRows,
  type TimelineSpec,
} from './timeline';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 5);
const day = (d: number) => T0 + d * DAY;

/** Three tasks in three lanes: A (0–4), B (4–9, depends on A), C a milestone at day 9. */
function spec(extra: Partial<TimelineSpec> = {}): TimelineSpec {
  return {
    width: 640,
    height: 240,
    lanes: ['Design', 'Build', 'Launch'],
    tasks: {
      start: Float64Array.of(day(0), day(4), day(9)),
      end: Float64Array.of(day(4), day(9), day(9)),
      lane: [0, 1, 2],
      color: ['var(--jc-series-1)', 'var(--jc-series-2)', 'var(--jc-series-3)'],
      label: ['Design', 'Build', 'Launch'],
    },
    dependencies: [
      [0, 1],
      [1, 2],
    ],
    x: { utc: true },
    ...extra,
  };
}

const rects = (m: ReturnType<typeof buildTimelineModel>) =>
  m.marks.filter((k): k is RectMark => k.type === 'rect');

describe('timeline: durations', () => {
  it('uses the largest whole unit', () => {
    expect(formatTimelineDuration(4.5 * DAY)).toBe('4.5 days');
    expect(formatTimelineDuration(3 * 3_600_000)).toBe('3 hr');
    expect(formatTimelineDuration(15 * 60_000)).toBe('15 min');
    expect(formatTimelineDuration(Number.NaN)).toBe('—');
    expect(formatTimelineDuration(2 * DAY, 'ru')).toMatch(/^2\sдн/);
  });
});

describe('timeline: packing', () => {
  it('puts overlapping tasks of a lane on separate sub-rows and reuses free rows', () => {
    // Lane 0: [0,5] [2,6] [5,8] → rows 0, 1, 0. Lane 1: one task.
    const { row, rows } = packTimelineRows([0, 2, 5, 1], [5, 6, 8, 3], [0, 0, 0, 1], 2);
    expect(Array.from(row)).toEqual([0, 1, 0, 0]);
    expect(Array.from(rows)).toEqual([2, 1]);
  });

  it('skips tasks without a start and gives empty lanes one row', () => {
    const { row, rows } = packTimelineRows([Number.NaN, 1], [2, 2], [0, 0], 3);
    expect(Array.from(row)).toEqual([0, 0]);
    expect(Array.from(rows)).toEqual([1, 1, 1]);
  });
});

describe('timeline: layout', () => {
  it('places bars from start to end on a time axis, one lane per band', () => {
    const m = buildTimelineModel(spec());
    const [a, b] = rects(m);
    expect(a && b).toBeTruthy();
    const x = m.frame.x as TimeScale;
    expect(a!.x).toBeCloseTo(x.map(day(0)));
    expect(a!.x + a!.width).toBeCloseTo(x.map(day(4)));
    expect(b!.x).toBeCloseTo(x.map(day(4)));
    // Lanes top to bottom.
    expect(b!.y).toBeGreaterThan(a!.y);
    expect(m.count).toBe(3);
    // Room at both ends of the full extent.
    expect(m.bounds[0]).toBeLessThan(day(0));
    expect(m.bounds[1]).toBeGreaterThan(day(9));
  });

  it('draws a task without duration as a milestone diamond', () => {
    const m = buildTimelineModel(spec());
    const ms = m.marks.filter((k): k is SymbolMark => k.type === 'symbol');
    expect(ms).toHaveLength(1);
    expect(ms[0]!.shape).toBe('diamond');
    expect(Array.from(ms[0]!.indices ?? [])).toEqual([2]);
    expect(ms[0]!.xs[0]).toBeCloseTo((m.frame.x as TimeScale).map(day(9)));
  });

  it('shows progress as a solid part over a pale bar', () => {
    const m = buildTimelineModel(
      spec({
        tasks: { ...spec().tasks, progress: Float64Array.of(0.5, Number.NaN, Number.NaN) },
      }),
    );
    const r = rects(m);
    const base = r.find((k) => k.key === 'task|0')!;
    const done = r.find((k) => k.key === 'task|0|done')!;
    expect(base.fillOpacity).toBeCloseTo(0.38);
    expect(done.width).toBeCloseTo(base.width / 2);
    expect(r.find((k) => k.key === 'task|1')!.fillOpacity).toBeUndefined();
  });

  it('draws dependency arrows from the end of one task to the start of the next', () => {
    const m = buildTimelineModel(spec());
    const line = m.marks.find((k): k is LineMark => k.type === 'line')!;
    // Two arrows separated by NaN.
    expect(Array.from(line.xs).filter((v) => Number.isNaN(v))).toHaveLength(2);
    const heads = m.marks.filter((k): k is PolygonMark => k.type === 'polygon');
    expect(heads).toHaveLength(2);
    const a = m.box(0)!;
    expect(line.xs[0]).toBeCloseTo(a.x + a.width);
    // Arrowhead tip at the start of B.
    expect(heads[0]!.xs[0]).toBeCloseTo(m.box(1)!.x);
  });

  it('routes around when the successor starts before the predecessor ends', () => {
    const m = buildTimelineModel(
      spec({ dependencies: [[1, 0]], tasks: { ...spec().tasks, progress: undefined } }),
    );
    const line = m.marks.find((k): k is LineMark => k.type === 'line')!;
    // across, down to the gap, back, down, into the start: 6 points + separator.
    expect(line.xs.length).toBe(7);
  });

  it('packs sub-rows inside a lane band', () => {
    const m = buildTimelineModel({
      ...spec(),
      lanes: ['Room'],
      rows: [2],
      tasks: {
        start: Float64Array.of(day(0), day(1)),
        end: Float64Array.of(day(3), day(4)),
        lane: [0, 0],
        row: [0, 1],
        color: ['red', 'blue'],
      },
      dependencies: [],
    });
    const [a, b] = rects(m).sort((p, q) => p.y - q.y);
    expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y);
  });

  it('hides tasks and their arrows', () => {
    const m = buildTimelineModel(
      spec({ tasks: { ...spec().tasks, hidden: [false, true, false] } }),
    );
    expect(m.count).toBe(2);
    expect(m.box(1)).toBeNull();
    expect(m.marks.some((k) => k.type === 'line')).toBe(false);
  });

  it('zooms to a domain and leaves out tasks outside it', () => {
    const m = buildTimelineModel(spec({ x: { utc: true, domain: [day(5), day(8)] } }));
    expect(m.frame.x.domain).toEqual([day(5), day(8)]);
    expect(m.box(0)).toBeNull();
    expect(m.box(1)).not.toBeNull();
    // Clamped to the bounds.
    const wide = buildTimelineModel(spec({ x: { domain: [day(-100), day(100)] } }));
    expect(wide.frame.x.domain).toEqual(wide.bounds);
  });

  it('labels inside bars that are wide enough, after them in auto mode', () => {
    const inside = buildTimelineModel(spec());
    expect(inside.labels.map((l) => l.text)).toEqual(['Design', 'Build']);
    // A milestone at the right edge has no room for its label; one at day 6 has.
    expect(buildTimelineModel(spec({ labels: 'auto' })).labels.map((l) => l.text)).not.toContain(
      'Launch',
    );
    const early = spec().tasks;
    const auto = buildTimelineModel(
      spec({
        labels: 'auto',
        tasks: {
          ...early,
          start: Float64Array.of(day(0), day(4), day(6)),
          end: Float64Array.of(day(4), day(9), day(6)),
        },
      }),
    );
    expect(auto.labels.map((l) => l.text)).toContain('Launch');
    expect(buildTimelineModel(spec({ labels: false })).labels).toHaveLength(0);
  });

  it('handles no tasks', () => {
    const m = buildTimelineModel({
      width: 300,
      height: 200,
      lanes: [],
      tasks: { start: new Float64Array(0), end: new Float64Array(0), lane: [], color: [] },
    });
    expect(m.count).toBe(0);
    expect(m.hitTest(100, 100)).toBe(-1);
    expect(m.step(-1, 'next')).toBe(-1);
  });
});

describe('timeline: interaction', () => {
  it('hit-tests bars and milestones', () => {
    const m = buildTimelineModel(spec());
    for (const t of [0, 1, 2]) {
      const b = m.box(t)!;
      expect(m.hitTest(b.x + b.width / 2, b.y + b.height / 2)).toBe(t);
    }
    const b = m.box(0)!;
    expect(m.hitTest(b.x + b.width + 40, b.y + b.height / 2)).toBe(-1);
    expect(m.hitTest(-10, -10)).toBe(-1);
  });

  it('moves through tasks lane by lane and between lanes', () => {
    const m = buildTimelineModel(spec());
    expect(m.step(-1, 'next')).toBe(0);
    expect(m.step(0, 'next')).toBe(1);
    expect(m.step(2, 'next')).toBe(2);
    expect(m.step(1, 'prev')).toBe(0);
    expect(m.step(0, 'last')).toBe(2);
    expect(m.step(0, 'down')).toBe(1);
    expect(m.step(1, 'up')).toBe(0);
    expect(m.step(0, 'up')).toBe(0);
  });

  it('anchors tooltips at the top centre and re-draws the active task', () => {
    const m = buildTimelineModel(spec());
    const b = m.box(0)!;
    expect(m.point(0)).toEqual({ x: b.x + b.width / 2, y: b.y });
    expect(m.activeMarks(0)[0]).toMatchObject({ type: 'rect', key: 'active|task|0' });
    expect(m.activeMarks(2)[0]).toMatchObject({ type: 'symbol', shape: 'diamond' });
    expect(m.activeMarks(7)).toEqual([]);
  });
});
