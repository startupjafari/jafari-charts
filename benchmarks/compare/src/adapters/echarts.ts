import { BarChart, LineChart, ScatterChart } from 'echarts/charts';
import { DataZoomComponent, GridComponent, TooltipComponent } from 'echarts/components';
import { init, use as register, type ECharts } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import type { Adapter } from '../harness';

register([
  BarChart,
  LineChart,
  ScatterChart,
  DataZoomComponent,
  GridComponent,
  TooltipComponent,
  CanvasRenderer,
]);

/** ECharts' common input: `[x, y]` pairs. */
type Pair = [number, number];

const COLOR = '#2563eb';

export function echartsAdapter(): Adapter<Pair[]> {
  let charts: ECharts[] = [];
  // ECharts draws on zrender's frame loop; `finished` fires once a chart is fully drawn.
  let finished: boolean[] = [];

  const dirty = () => {
    finished = finished.map(() => false);
  };

  return {
    lib: 'echarts',
    prepare: ({ x, y }) => {
      const out: Pair[] = new Array(x.length);
      for (let i = 0; i < x.length; i++) out[i] = [x[i] as number, y[i] as number];
      return out;
    },
    window: (pairs, from, count) => pairs.slice(from, from + count),
    mount(hosts, data, config) {
      const kind = config.chart;
      finished = hosts.map(() => false);
      charts = hosts.map((host, i) => {
        const chart = init(host, null, {
          renderer: 'canvas',
          width: config.width,
          height: config.height,
          devicePixelRatio: config.dpr,
        });
        chart.on('finished', () => {
          finished[i] = true;
        });
        chart.setOption({
          animation: false,
          grid: { left: 56, right: 16, top: 16, bottom: 32 },
          tooltip: { trigger: kind === 'scatter' ? 'item' : 'axis' },
          xAxis: { type: 'value', min: 'dataMin', max: 'dataMax' },
          yAxis: { type: 'value', scale: kind !== 'bar' },
          dataZoom: [{ type: 'inside', xAxisIndex: 0 }],
          series: [
            {
              type: kind === 'bar' ? 'bar' : kind === 'scatter' ? 'scatter' : 'line',
              data,
              color: COLOR,
              // Performance guide: sampling for lines, `large` for bars and scatter. Progressive
              // (multi-frame) drawing is off so every frame shows the whole chart, as with the
              // other libraries.
              ...(kind === 'line' || kind === 'area'
                ? { showSymbol: false, sampling: 'lttb', lineStyle: { width: 1.5 } }
                : { large: true }),
              ...(kind === 'area' ? { areaStyle: { opacity: 0.25 } } : {}),
              ...(kind === 'scatter' ? { symbolSize: 4 } : {}),
              progressive: 0,
            },
          ],
        });
        return chart;
      });
    },
    setData(data) {
      dirty();
      for (const c of charts) c.setOption({ series: [{ data }] });
    },
    setView(lo, hi) {
      dirty();
      for (const c of charts) c.dispatchAction({ type: 'dataZoom', startValue: lo, endValue: hi });
    },
    resetView() {
      dirty();
      for (const c of charts) c.dispatchAction({ type: 'dataZoom', start: 0, end: 100 });
    },
    unmount() {
      for (const c of charts) {
        const host = c.getDom();
        c.dispose();
        host.replaceChildren();
      }
      charts = [];
      finished = [];
    },
    ready: () => finished.length > 0 && finished.every(Boolean),
  };
}
