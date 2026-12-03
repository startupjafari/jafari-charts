import { type CartesianFrame, type Extent } from '@startupjafari/charts-core';
import {
  buildCartesianModel,
  cartesianDomains,
  markComplexity,
  type CartesianModel,
  type CartesianSpec,
  type MotionTiming,
} from '@startupjafari/charts-core/internal';
import { useMemo, useRef, useState } from 'react';
import { useFrameClock } from '../../hooks/useFrameClock';
import { useIsomorphicLayoutEffect } from '../../internal/env';
import type { ChartRoot } from '../../internal/useChartRoot';
import { createCartesianMotion, type ValuePositions } from './motion';

export interface AnimatedModelOptions {
  root: ChartRoot;
  /** The settled chart: data, sizes, options and the zoom target. */
  spec: CartesianSpec;
  /** Where the values sit along x (to carry them across a data change). */
  positions: ValuePositions;
  /** Settled continuous x domain (`null` on band axes). */
  x: Extent | null;
  /** The x domain follows a pointer this render: draw it at once. */
  xInstant: boolean;
}

/**
 * Lays out a cartesian chart from its parameters as they are at the current animation frame
 * (see `createCartesianMotion`). One frame is requested at a time while anything still moves;
 * a settled chart schedules nothing and keeps its model and frame objects.
 */
export function useAnimatedModel({ root, spec, positions, x, xInstant }: AnimatedModelOptions): {
  model: CartesianModel;
  frame: CartesianFrame;
} {
  const [motion] = useState(createCartesianMotion);
  const clock = useFrameClock(motion.stamp);
  const sizeKey = `${root.width}x${root.height}`;
  const lastSize = useRef(sizeKey);
  const complexity = useRef(0);
  const { enabled, duration, easing, maxComplexity } = root.animation;
  const timing = useMemo<MotionTiming | null>(
    () => (enabled && duration > 0 ? { duration, easing } : null),
    [enabled, duration, easing],
  );
  // Size changes, the first measurement and heavy scenes never animate.
  const live =
    root.ready && lastSize.current === sizeKey && complexity.current <= maxComplexity
      ? timing
      : null;

  const settled = useMemo(() => cartesianDomains(spec), [spec]);
  const state = motion.update(
    {
      x,
      xInstant,
      y: settled.y,
      yLog: spec.y?.scale === 'log',
      y2: settled.y2,
      y2Log: spec.y2?.scale === 'log',
      series: spec.series,
      positions,
    },
    live,
    clock.now,
  );
  const { view, series } = state;
  const laidOut = useMemo(
    () =>
      buildCartesianModel(
        view || series !== spec.series ? { ...spec, series, ...(view ? { view } : {}) } : spec,
      ),
    [spec, view, series],
  );
  // The label columns need another width: this frame keeps the drawn one (a second layout,
  // only on the frame the width starts to move; later frames pass it in `view`).
  // Without timing they jump: a width still moving in `view` is dropped.
  const widths = motion.labels(laidOut.frame.labelWidths, live, clock.now);
  const model = widths
    ? widths.left !== view?.labelWidths?.left || widths.right !== view?.labelWidths?.right
      ? buildCartesianModel({ ...spec, series, view: { ...view, labelWidths: widths } })
      : laidOut
    : view?.labelWidths
      ? buildCartesianModel({ ...spec, series, view: { ...view, labelWidths: undefined } })
      : laidOut;
  const frame = motion.ticks(model.frame, live, clock.now);

  useIsomorphicLayoutEffect(() => {
    lastSize.current = sizeKey;
    complexity.current = markComplexity(model.marks);
    if (motion.moving(clock.now)) clock.request();
  });
  return { model, frame };
}
