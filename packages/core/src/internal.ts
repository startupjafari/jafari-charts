/**
 * @startupjafari/charts-core/internal — engine internals shared by the Jafari Charts
 * packages (`charts-react`, `charts-canvas`).
 *
 * **No stability promise.** These names are outside Semantic Versioning: they change
 * with rendering features and may change or disappear in any release, including
 * patches. The umbrella `@startupjafari/charts/core` does not re-export them. Public
 * names live in `@startupjafari/charts-core`.
 */

// Motion and tick flow
export {
  createMotion,
  createDomainMotion,
  type MotionTiming,
  type Motion,
  type DomainMotion,
} from './interpolation/motion';
export { createTickFlow, type TickFlow } from './layout/tick-flow';
export { carryValues, carryCategories } from './data/morph';

// Large data: column reads and viewport decimation
export { readColumns, type ColumnRead } from './data/columns';
export {
  decimate,
  decimationWidth,
  minMaxGrid,
  minMaxGridReusing,
  type DecimateOptions,
} from './data/downsample';
export { markAppendOnly, isAppendOnly, extendExtent } from './data/summary';

// Scheduling and zoom glue
export {
  frameThrottle,
  requestFrame,
  cancelFrame,
  type FrameThrottled,
} from './interaction/scheduler';
export {
  clampDomain,
  zoomDomain,
  panDomain,
  isFullDomain,
  wheelZoomFactor,
  type ZoomLimits,
} from './interaction/zoom';

// Scene batching and transitions
export { styleKey, batchMarks, pickStyle, type MarkBatch } from './scene/draw';
export {
  enterState,
  interpolateMark,
  transitionMarks,
  markComplexity,
  type MarkTransition,
} from './scene/transition';

// Layout
export {
  tickLabelWidth,
  continuousTicks,
  anchorEdges,
  bandTicks,
  maxLabelWidth,
  LABEL_LINE_HEIGHT,
  type ContinuousScale,
  type ContinuousTickOptions,
  type BandTickOptions,
} from './layout/axis';
export {
  resolveValueDomain,
  computeCartesianFrame,
  scalePosition,
  baselinePosition,
  type ValueDomainOptions,
  type AxisSpec,
  type FrameOptions,
} from './layout/cartesian';
export {
  computePolarFrame,
  arcBounds,
  pieLayout,
  pointAngle,
  hitTestSlices,
  TAU,
  type PolarFrame,
  type PieSlice,
  type PieOptions,
} from './layout/polar';

// Chart models
export {
  cartesianDomains,
  buildCartesianModel,
  xExtent,
  type CartesianSeriesType,
  type CartesianSeriesSpec,
  type CartesianAxisOptions,
  type CartesianSpec,
  type CartesianView,
  type CartesianDomains,
  type CartesianHit,
  type CartesianModel,
} from './charts/cartesian';
export { computeWaterfall, type WaterfallKind, type WaterfallResult } from './charts/waterfall';
export {
  buildPieModel,
  buildRadialProgressModel,
  buildGaugeModel,
  type PieSpec,
  type PieModel,
  type RadialProgressSpec,
  type RadialProgressModel,
  type GaugeSpec,
  type GaugeModel,
} from './charts/polar';
export {
  resolveHeatmapColors,
  heatmapCellStyle,
  heatmapActiveMarks,
  sortHeatmapCells,
  buildHeatmapModel,
  type HeatmapColorOptions,
  type HeatmapBucket,
  type EmptyFill,
  type HeatmapCellStyle,
  type InkStyle,
  type HeatmapColorScale,
  type HeatmapFrameAxis,
  type HeatmapSpec,
  type HeatmapModel,
} from './charts/heatmap';
export {
  toCalendarDay,
  fromCalendarDay,
  calendarWeekday,
  calendarDate,
  calendarDay,
  calendarIso,
  localeWeekStart,
  aggregateCalendarDays,
  buildCalendarModel,
  type CalendarDays,
  type CalendarSpec,
  type CalendarBlock,
  type CalendarModel,
} from './charts/calendar';
export {
  buildScatterModel,
  type ScatterGroupSpec,
  type ScatterAxisOptions,
  type ScatterSpec,
  type ScatterPoint,
  type ScatterStep,
  type ScatterModel,
} from './charts/scatter';
export {
  radarLabelPlacement,
  buildRadarModel,
  type RadarSeriesSpec,
  type RadarSpec,
  type RadarRing,
  type RadarModel,
} from './charts/radar';
export {
  funnelPercent,
  buildFunnelModel,
  type FunnelSpec,
  type FunnelStage,
  type FunnelModel,
} from './charts/funnel';
export {
  buildTreemapModel,
  type TreemapModelSpec,
  type TreemapBranch,
  type TreemapTile,
  type TreemapModel,
} from './charts/treemap';
export {
  thresholdSturges,
  thresholdFreedmanDiaconis,
  thresholdScott,
  niceThresholds,
  histogramThresholds,
  binIndex,
  computeHistogram,
  type HistogramBinning,
  type HistogramNormalize,
  type HistogramOptions,
  type HistogramResult,
} from './charts/histogram';
export {
  packTimelineRows,
  formatTimelineDuration,
  buildTimelineModel,
  type TimelineTasks,
  type TimelineSpec,
  type TimelineStep,
  type TimelineModel,
} from './charts/timeline';

// Hierarchy, flow, graph and map models (sunburst, sankey, tree, network, geo)
export { childKeys } from './charts/treemap';
export {
  SUNBURST_CENTER,
  buildSunburstModel,
  type SunburstSpec,
  type SunburstArc,
  type SunburstModel,
} from './charts/sunburst';
export {
  sankeyLayout,
  type SankeyLinkInput,
  type SankeyAlign,
  type SankeyLayoutOptions,
  type SankeyNodeLayout,
  type SankeyLinkLayout,
  type SankeyLayout,
} from './algorithms/sankey';
export {
  buildSankeyModel,
  type SankeySpec,
  type SankeyNode,
  type SankeyLink,
  type SankeyModel,
} from './charts/sankey';
export { tidyTree } from './algorithms/tidy-tree';
export {
  buildTreeModel,
  type TreeOrientation,
  type TreeLinkShape,
  type TreeSpec,
  type TreeNode,
  type TreeRow,
  type TreeModel,
} from './charts/tree';
export {
  forceLayout,
  seededRandom,
  BARNES_HUT_MIN,
  type ForceLink,
  type ForceOptions,
  type ForceResult,
} from './algorithms/force';
export {
  buildNetworkModel,
  type NetworkSpec,
  type NetworkNode,
  type NetworkModel,
} from './charts/network';
export {
  rawProjection,
  wrapLongitude,
  prepareGeo,
  fitBox,
  type RawProjection,
  type GeoProjectionOptions,
  type GeoShape,
  type PreparedGeo,
  type GeoFit,
} from './geo/projection';
export { buildGeoModel, type ViewWindow, type GeoSpec, type GeoModel } from './charts/geo';

// Locale fallback (Kazakh ICU data for runtimes without it)
export {
  lacksIntlData,
  kazakhDateFormat,
  kazakhNumberFormat,
  resolveFormatLocale,
} from './formatting/locale-data';
