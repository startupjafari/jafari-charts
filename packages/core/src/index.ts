/**
 * @startupjafari/charts-core — framework-independent math core of Jafari Charts.
 * No runtime dependencies; no DOM or React access.
 *
 * This entry is the public API, covered by Semantic Versioning: every name is listed
 * explicitly. The engine internals the sibling packages share (chart models, layout,
 * motion, tick flow, transitions, zoom and scheduling glue) are exported from
 * `@startupjafari/charts-core/internal`, which carries no stability promise.
 */

// Shared types
export {
  type Extent,
  type Point,
  type Size,
  type Rect,
  type Margins,
  type AxisValue,
  type RawNumeric,
  type KeysMatching,
  type NumericKey,
  type DimensionKey,
  type Locale,
} from './types';

// Scales and ticks
export { tickIncrement, tickStep, linearTicks, niceDomain, precisionForStep } from './scales/ticks';
export { createLinearScale, type LinearScaleOptions, type LinearScale } from './scales/linear';
export { createLogScale, type LogScaleOptions, type LogScale } from './scales/log';
export {
  chooseTimeInterval,
  floorTime,
  offsetTime,
  timeTicks,
  timeTickFormat,
  createTimeScale,
  DURATION,
  type TimeUnit,
  type TimeInterval,
  type TimeOptions,
  type TimeScaleOptions,
  type TimeScale,
} from './scales/time';
export {
  isBandScale,
  createBandScale,
  createPointScale,
  type BandScaleOptions,
  type BandScale,
  type PointScaleOptions,
} from './scales/band';
export { createOrdinalScale, type OrdinalScaleOptions, type OrdinalScale } from './scales/ordinal';

// Geometry
export { buildPath, PathBuilder, type PathSink } from './geometry/path';
export {
  definedRuns,
  drawLine,
  drawArea,
  drawRoundedRect,
  toCanvasAngle,
  polarToCartesian,
  drawArc,
  drawSymbol,
  drawPolygon,
  SYMBOL_SHAPES,
  type CornerRadii,
  type ArcSpec,
  type SymbolShape,
} from './geometry/shapes';

// Curves, easing and tween
export { drawCurve, reverseCurve, CURVES, type CurveType } from './interpolation/curves';
export {
  resolveEasing,
  linear,
  quadOut,
  cubicOut,
  cubicInOut,
  expoOut,
  backOut,
  EASINGS,
  type EasingFunction,
  type EasingName,
} from './interpolation/easing';
export { lerp, interpolateArray, tween, type TweenOptions } from './interpolation/tween';

// Formatting, messages and locales
export {
  getNumberFormat,
  formatNumber,
  formatCompact,
  formatPercent,
  formatCurrency,
  createTickFormat,
  formatAuto,
  MISSING_VALUE,
  type NumberFormatOptions,
} from './formatting/number';
export {
  getDateFormat,
  formatDate,
  inferDateFormat,
  type DateFormatOptions,
} from './formatting/date';
export { getMessages, MESSAGES, type ChartMessages } from './formatting/messages';
export { estimateTextWidth, truncateText, wrapText, type WrappedText } from './formatting/text';
export { type Formatter } from './formatting/locale-data';

// Data utilities
export { toNumber, isFiniteNumber, isDateString, toTime, toLabel } from './data/values';
export {
  access,
  detectDimensionType,
  numericColumn,
  timeColumn,
  labelColumn,
  countDefined,
  type Accessor,
  type DimensionType,
} from './data/columns';
export { stack, toShares, sum, type StackOffset, type StackResult } from './data/stack';
export { lttb, minMaxDownsample, downsample, type DownsampleMethod } from './data/downsample';
export { groupBy, isSortedAscending, sortIndices, permute, mapPositions } from './data/group';

// Algorithms
export {
  bisectLeft,
  bisectRight,
  nearestIndex,
  extent,
  extentOf,
  clamp,
} from './algorithms/search';
export { KDTree } from './algorithms/kdtree';
export {
  hierarchy,
  treemap,
  type HierarchyInput,
  type TreemapNode,
  type TreemapOptions,
} from './algorithms/treemap';

// Store
export { createStore, type Listener, type Store } from './interaction/store';

// Color
export {
  parseColor,
  formatColor,
  mixColors,
  sampleRamp,
  relativeLuminance,
  contrastRatio,
  readableTextColor,
  withAlpha,
  onFillColor,
  type RGBA,
} from './color/color';

// Scene: marks and drawing
export {
  areaGradient,
  type GradientStop,
  type LinearGradientPaint,
  type Paint,
  type MarkStyle,
  type RectMark,
  type ArcMark,
  type LineMark,
  type AreaMark,
  type SymbolMark,
  type PolygonMark,
  type RuleMark,
  type Mark,
  type MarkType,
  type TextMark,
} from './scene/marks';
export { drawMark, markPath, isStrokeMark } from './scene/draw';

// Types the public React API refers to (the rest of these modules is internal)
export { type AxisTick } from './layout/axis';
export { type AnyScale, type CartesianFrame } from './layout/cartesian';
export { type GaugeBand } from './charts/polar';
export { type FunnelVariant, type FunnelPercentBase } from './charts/funnel';
export {
  type GeoPosition,
  type GeoGeometry,
  type GeoFeature,
  type GeoFeatureCollection,
  type GeoProjectionName,
  type GeoBounds,
} from './geo/projection';
