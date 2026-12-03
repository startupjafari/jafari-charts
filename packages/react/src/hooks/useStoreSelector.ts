import type { Store } from '@startupjafari/charts-core';
import { useCallback, useSyncExternalStore } from 'react';

/**
 * Subscribes to a slice of a store; re-renders only when the selected value changes.
 *
 * @experimental Building block for new chart types: outside semver until a 1.x release
 * declares it stable, so a minor version may change it.
 */
export function useStoreSelector<S extends object, R>(
  store: Store<S>,
  selector: (state: S) => R,
): R {
  const get = useCallback(() => selector(store.getState()), [store, selector]);
  return useSyncExternalStore(store.subscribe, get, get);
}
