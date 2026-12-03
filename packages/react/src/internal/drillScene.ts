import type { Mark } from '@startupjafari/charts-core';
import { createContext, useContext, useRef, type RefObject } from 'react';
import { useIsomorphicLayoutEffect } from './env';

/** A chart's drawn scene as a drill-down level sees it: its marks and where they are drawn. */
export interface DrillScene {
  /** Settled data marks in the chart's pixel space (not an entry-animation frame). */
  marks: readonly Mark[];
  /** The element whose top-left corner is the origin of the marks. */
  element: HTMLElement;
  /** Marks of the item the chart has active (hovered or focused), if any. */
  active: () => readonly Mark[] | undefined;
}

/** Provided by `DrillDown` around each level, so any chart inside can take part in the morph. */
export interface DrillSceneHost {
  /** A chart publishes its scene (`null` when it has nothing drawn or unmounts). */
  publish(owner: object, scene: DrillScene | null): void;
  /** True while a level is being morphed in: charts skip their own entry animation. */
  entering(): boolean;
}

export const DrillSceneContext = createContext<DrillSceneHost | null>(null);

/**
 * Publishes a chart's scene to the drill-down around it, if any. A no-op elsewhere: charts
 * do not depend on being drilled.
 */
export function useDrillScene(
  marks: readonly Mark[],
  element: RefObject<HTMLElement | null>,
  drawn: boolean,
  active: () => readonly Mark[] | undefined,
): DrillSceneHost | null {
  const host = useContext(DrillSceneContext);
  const owner = useRef({}).current;
  useIsomorphicLayoutEffect(() => {
    if (!host) return;
    const el = element.current;
    host.publish(owner, drawn && el ? { marks, element: el, active } : null);
  }, [host, marks, drawn, active]);
  useIsomorphicLayoutEffect(() => {
    if (!host) return;
    return () => host.publish(owner, null);
  }, [host]);
  return host;
}
