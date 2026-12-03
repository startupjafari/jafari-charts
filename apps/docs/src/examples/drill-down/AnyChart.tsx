import {
  AreaChart,
  BarChart,
  DonutChart,
  DrillDown,
  FunnelChart,
  HorizontalBarChart,
  LineChart,
  PieChart,
  RadarChart,
  ScatterChart,
  TreemapChart,
  type DrillDownLevel,
} from '@startupjafari/charts';
import { useState, type ReactNode } from 'react';
import { enrolment, type Unit } from '../data';

type Draw = (level: DrillDownLevel<Unit>) => ReactNode;

const h = 260;

/** Every chart draws a level the same way: its items plus `{...drill}`. */
const charts: Record<string, Draw> = {
  Donut: ({ items, drill }) => (
    <DonutChart data={items} labelKey="name" valueKey="value" height={h} {...drill} />
  ),
  Pie: ({ items, drill }) => (
    <PieChart data={items} labelKey="name" valueKey="value" height={h} {...drill} />
  ),
  Bars: ({ items, drill }) => (
    <BarChart data={items} xKey="name" yKey="value" label="Students" height={h} {...drill} />
  ),
  'Horizontal bars': ({ items, drill }) => (
    <HorizontalBarChart
      data={items}
      xKey="name"
      yKey="value"
      label="Students"
      height={h}
      {...drill}
    />
  ),
  Line: ({ items, drill }) => (
    <LineChart data={items} xKey="name" yKey="value" label="Students" height={h} {...drill} />
  ),
  Area: ({ items, drill }) => (
    <AreaChart data={items} xKey="name" yKey="value" label="Students" height={h} {...drill} />
  ),
  Funnel: ({ items, drill }) => (
    <FunnelChart data={items} labelKey="name" valueKey="value" height={h} {...drill} />
  ),
  Treemap: ({ items, drill }) => (
    <TreemapChart
      data={items}
      groupKey="name"
      labelKey="name"
      valueKey="value"
      height={h}
      {...drill}
    />
  ),
  Radar: ({ items, drill }) => (
    <RadarChart
      data={items}
      labelKey="name"
      series={[{ key: 'value', label: 'Students' }]}
      height={h}
      {...drill}
    />
  ),
  Scatter: ({ items, drill }) => (
    <ScatterChart
      data={items.map((u, i) => ({ ...u, rank: i + 1 }))}
      xKey="rank"
      yKey="value"
      labelKey="name"
      height={h}
      {...drill}
    />
  ),
};
const names = Object.keys(charts);

/**
 * Any chart at any level: pick a chart per level and click through. The clicked shape is cut
 * into pieces that flow into the marks of the next chart, whatever the two charts are.
 */
export default function AnyChart() {
  const [kinds, setKinds] = useState(['Pie', 'Bars', 'Treemap']);
  return (
    <div>
      <div className="demo-controls">
        {kinds.map((kind, depth) => (
          <label key={depth} className="demo-caption">
            Level {depth + 1}{' '}
            <select
              className="btn btn-sm"
              value={kind}
              onChange={(e) => setKinds(kinds.map((k, i) => (i === depth ? e.target.value : k)))}
            >
              {names.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <DrillDown
        data={enrolment}
        rootLabel="University"
        render={(level) => charts[kinds[level.depth] ?? 'Bars']!(level)}
      />
    </div>
  );
}
