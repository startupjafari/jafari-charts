import {
  BarChart,
  definePlugin,
  useChartCoordinates,
  type ChartPlugin,
  type ChartPluginLayerProps,
} from '@startupjafari/charts';
import { useMemo, useState } from 'react';
import { registrations } from '../data';

const average = registrations.reduce((sum, r) => sum + r.students, 0) / registrations.length;

/** A layer is a React component rendered inside the chart, in chart pixels. */
function AverageLine({ chart }: ChartPluginLayerProps) {
  const { y } = useChartCoordinates(); // data value → pixel (cartesian charts)
  const { plot } = chart;
  const py = y(average);
  return (
    <g>
      <line
        x1={plot.x}
        x2={plot.x + plot.width}
        y1={py}
        y2={py}
        stroke="var(--jc-text)"
        strokeDasharray="6 4"
      />
      <text x={plot.x + plot.width} y={py - 6} textAnchor="end" fill="var(--jc-text)" fontSize={12}>
        Average {Math.round(average)}
      </text>
    </g>
  );
}

export default function Custom() {
  const [log, setLog] = useState<string[]>([]);
  // A plugin may also observe the chart: hover, click (pointer and keyboard) and zoom.
  const plugins = useMemo<ChartPlugin[]>(
    () => [
      definePlugin({
        name: 'average-line',
        foreground: AverageLine,
        onClick: ({ item, source }) =>
          setLog((l) => [`${registrations[item.position]?.month} (${source})`, ...l].slice(0, 4)),
      }),
    ],
    [],
  );
  return (
    <>
      <BarChart data={registrations} xKey="month" yKey="students" plugins={plugins} height={240} />
      <output className="demo-output">clicked: {log.join(' · ') || '—'}</output>
    </>
  );
}
