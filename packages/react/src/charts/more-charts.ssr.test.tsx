import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CandlestickChart } from './cartesian/CandlestickChart';
import { ColumnChart } from './cartesian/charts';
import { HistogramChart } from './cartesian/HistogramChart';
import { BubbleChart } from './scatter/BubbleChart';
import { GanttChart, TimelineChart } from './timeline/TimelineChart';

const prices = [
  { date: '2026-03-02', open: 100, high: 106, low: 98, close: 104, volume: 1200 },
  { date: '2026-03-03', open: 104, high: 105, low: 96, close: 97, volume: 2400 },
];
const plan = [
  { task: 'Design', start: '2026-03-02', end: '2026-03-06', done: 0.5 },
  { task: 'Build', start: '2026-03-06', end: '2026-03-20', after: 'Design' },
];

describe('server rendering of histogram, candlestick, timeline and the aliases', () => {
  it('renders deterministic HTML without browser globals', () => {
    expect(typeof window).toBe('undefined');
    const charts = [
      <HistogramChart key="h" data={[1, 2, 2, 3, 5, 8, 13]} />,
      <CandlestickChart
        key="c"
        data={prices}
        xKey="date"
        openKey="open"
        highKey="high"
        lowKey="low"
        closeKey="close"
        volumeKey="volume"
      />,
      <GanttChart
        key="g"
        data={plan}
        labelKey="task"
        startKey="start"
        endKey="end"
        progressKey="done"
        dependenciesKey="after"
      />,
      <TimelineChart key="t" data={plan} labelKey="task" startKey="start" endKey="end" />,
      <ColumnChart key="col" data={prices} xKey="date" yKey="volume" />,
      <BubbleChart key="b" data={prices} xKey="open" yKey="close" sizeKey="volume" />,
    ];
    for (const chart of charts) {
      const html = renderToString(chart);
      expect(html).toContain('<svg');
      expect(html).toContain('class="jc-root"');
      expect(html).toContain('width="640"');
      expect(renderToString(chart)).toBe(html);
    }
  });
});
