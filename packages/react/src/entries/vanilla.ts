/**
 * Framework-free mounting: `createChart(element, chart, props)` renders a chart (the React
 * implementation; React and React DOM are peer dependencies) into any DOM element.
 */
export { createChart, loadChart, isChartType, CHART_TYPES } from '../vanilla/createChart';
export type { ChartHandle, ChartType, ChartTypeProps, ChartRow } from '../vanilla/createChart';
