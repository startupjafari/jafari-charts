import {
  BarController,
  BarElement,
  Chart,
  Decimation,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  ScatterController,
  Tooltip,
  type ChartConfiguration,
} from 'chart.js';
import type { Adapter } from '../harness';

Chart.register(
  BarController,
  BarElement,
  Decimation,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  ScatterController,
  Tooltip,
);

/** Chart.js' fast-path input: `{x, y}` objects with `parsing: false` and `normalized: true`. */
type Point = { x: number; y: number };

const COLOR = '#2563eb';

export function chartjsAdapter(): Adapter<Point[]> {
  let charts: Chart[] = [];

  return {
    lib: 'chartjs',
    prepare: ({ x, y }) => {
      const out: Point[] = new Array(x.length);
      for (let i = 0; i < x.length; i++) out[i] = { x: x[i] as number, y: y[i] as number };
      return out;
    },
    window: (points, from, count) => points.slice(from, from + count),
    mount(hosts, data, config) {
      charts = hosts.map((host) => {
        const canvas = document.createElement('canvas');
        canvas.style.width = `${config.width}px`;
        canvas.style.height = `${config.height}px`;
        canvas.width = config.width;
        canvas.height = config.height;
        host.append(canvas);
        const kind = config.chart;
        const cfg: ChartConfiguration<'line' | 'bar' | 'scatter', Point[]> = {
          type: kind === 'bar' ? 'bar' : kind === 'scatter' ? 'scatter' : 'line',
          data: {
            datasets: [
              {
                // Shared by every chart of a dashboard, like the other libraries' data.
                data,
                borderColor: COLOR,
                backgroundColor: kind === 'area' ? 'rgba(37,99,235,0.25)' : COLOR,
                borderWidth: kind === 'bar' ? 0 : 1.5,
                pointRadius: kind === 'scatter' ? 2 : 0,
                fill: kind === 'area' ? 'origin' : false,
              },
            ],
          },
          options: {
            animation: false,
            responsive: false,
            devicePixelRatio: config.dpr,
            // Performance guide: pre-parsed, sorted data and decimation for lines.
            parsing: false,
            normalized: true,
            scales: { x: { type: 'linear' }, y: { type: 'linear' } },
            plugins: {
              legend: { display: false },
              decimation: { enabled: kind === 'line' || kind === 'area', algorithm: 'lttb' },
            },
          },
        };
        return new Chart(canvas, cfg as ChartConfiguration);
      });
    },
    setData(data) {
      for (const c of charts) {
        const ds = c.data.datasets[0];
        if (ds) ds.data = data;
        c.update('none');
      }
    },
    setView(lo, hi) {
      for (const c of charts) {
        const x = c.options.scales?.x;
        if (x) {
          x.min = lo;
          x.max = hi;
        }
        c.update('none');
      }
    },
    resetView() {
      for (const c of charts) {
        const x = c.options.scales?.x;
        if (x) {
          delete x.min;
          delete x.max;
        }
        c.update('none');
      }
    },
    unmount() {
      for (const c of charts) {
        const canvas = c.canvas;
        c.destroy();
        canvas.remove();
      }
      charts = [];
    },
    ready: () => charts.length > 0,
  };
}
