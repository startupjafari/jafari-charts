import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import type { Adapter } from '../harness';

/** uPlot's only input: columns (`[xs, ys]`), typed arrays welcome. */
type Cols = [Float64Array, Float64Array];

const COLOR = '#2563eb';

export function uplotAdapter(): Adapter<Cols> {
  let plots: uPlot[] = [];
  let xMin = 0;
  let xMax = 1;

  const extent = (data: Cols) => {
    xMin = data[0][0] ?? 0;
    xMax = data[0][data[0].length - 1] ?? 1;
  };

  return {
    lib: 'uplot',
    prepare: ({ x, y }) => [x, y],
    window: ([x, y], from, count) => [
      x.subarray(from, from + count),
      y.subarray(from, from + count),
    ],
    mount(hosts, data, config) {
      const kind = config.chart;
      extent(data);
      plots = hosts.map((host) => {
        const series: uPlot.Series = {
          stroke: COLOR,
          width: 1.5,
          ...(kind === 'area' ? { fill: 'rgba(37,99,235,0.25)' } : {}),
          ...(kind === 'bar'
            ? { fill: COLOR, width: 0, paths: uPlot.paths.bars?.({ size: [0.6, 100] }) }
            : {}),
          ...(kind === 'scatter'
            ? {
                paths: () => null,
                points: { show: true, size: 4, width: 0, fill: COLOR, stroke: COLOR },
              }
            : { points: { show: false } }),
        };
        return new uPlot(
          {
            width: config.width,
            height: config.height,
            legend: { show: false },
            scales: { x: { time: false } },
            series: [{}, series],
          },
          data as unknown as uPlot.AlignedData,
          host,
        );
      });
    },
    setData(data) {
      extent(data);
      for (const u of plots) u.setData(data as unknown as uPlot.AlignedData);
    },
    setView(lo, hi) {
      for (const u of plots) u.setScale('x', { min: lo, max: hi });
    },
    resetView() {
      for (const u of plots) u.setScale('x', { min: xMin, max: xMax });
    },
    unmount() {
      for (const u of plots) u.destroy();
      plots = [];
    },
    // uPlot commits in a microtask, before the frame the harness waits for.
    ready: () => plots.length > 0,
  };
}
