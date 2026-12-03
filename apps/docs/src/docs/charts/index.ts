import type { ChartDoc } from '../types';
import { areaChart } from './area-chart';
import { barChart } from './bar-chart';
import { calendarHeatmap } from './calendar-heatmap';
import { comboChart } from './combo-chart';
import { donutChart } from './donut-chart';
import { drillDown } from './drill-down';
import { funnelChart } from './funnel-chart';
import { gaugeChart } from './gauge-chart';
import { groupedBarChart } from './grouped-bar-chart';
import { heatmapChart } from './heatmap-chart';
import { horizontalBarChart } from './horizontal-bar-chart';
import { lineChart } from './line-chart';
import { pieChart } from './pie-chart';
import { radarChart } from './radar-chart';
import { radialProgressChart } from './radial-progress-chart';
import { scatterChart } from './scatter-chart';
import { sparkline } from './sparkline';
import { stackedAreaChart } from './stacked-area-chart';
import { stackedBarChart } from './stacked-bar-chart';
import { treemapChart } from './treemap-chart';
import { waterfallChart } from './waterfall-chart';
import { histogramChart } from './histogram-chart';
import { candlestickChart } from './candlestick-chart';
import { timelineChart } from './timeline-chart';
import { sunburstChart } from './sunburst-chart';
import { sankeyChart } from './sankey-chart';
import { treeChart } from './tree-chart';
import { networkChart } from './network-chart';
import { geoChart } from './geo-chart';

/**
 * Chart pages, in navigation order (grouped by `group` in the sidebar).
 * To add a chart: put its examples in `src/examples/<slug>/`, describe the page
 * in a `ChartDoc` in this folder, and list it here.
 */
export const CHARTS: readonly ChartDoc[] = [
  lineChart,
  areaChart,
  barChart,
  horizontalBarChart,
  groupedBarChart,
  stackedBarChart,
  donutChart,
  pieChart,
  sparkline,
  radialProgressChart,
  heatmapChart,
  radarChart,
  scatterChart,
  funnelChart,
  treemapChart,
  gaugeChart,
  waterfallChart,
  comboChart,
  calendarHeatmap,
  stackedAreaChart,
  histogramChart,
  candlestickChart,
  timelineChart,
  drillDown,
  sunburstChart,
  sankeyChart,
  treeChart,
  networkChart,
  geoChart,
];

/** Chart types proper: every page but `DrillDown`, which connects charts rather than draws one. */
export const CHART_TYPES: readonly ChartDoc[] = CHARTS.filter((c) => c.component !== 'DrillDown');
