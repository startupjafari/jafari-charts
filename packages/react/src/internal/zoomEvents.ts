import type { Store } from '@startupjafari/charts-core';
import type { ChartZoomEvent } from '../plugins/types';
import type { InteractionState } from '../providers/ChartContext';

type Listener = (event: ChartZoomEvent) => void;

/** Zoom listeners per chart, keyed by the chart's interaction store. */
const listeners = new WeakMap<Store<InteractionState>, Set<Listener>>();

/** Reports a zoom or pan of a chart's axis to its plugins. */
export function emitZoom(store: Store<InteractionState>, event: ChartZoomEvent): void {
  listeners.get(store)?.forEach((l) => l(event));
}

/** Listens to a chart's zoom events; returns the function that stops listening. */
export function subscribeZoom(store: Store<InteractionState>, listener: Listener): () => void {
  let set = listeners.get(store);
  if (!set) listeners.set(store, (set = new Set()));
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}
