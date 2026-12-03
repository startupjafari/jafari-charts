import type { ChartPlugin } from './types';

const EMPTY: readonly ChartPlugin[] = [];

/**
 * Outer plugins followed by the inner ones; an inner plugin replaces an outer plugin with the
 * same name.
 *
 * @internal
 */
export function mergePlugins(
  outer: readonly ChartPlugin[] | undefined,
  inner: readonly ChartPlugin[] | undefined,
): readonly ChartPlugin[] {
  if (!inner?.length) return outer ?? EMPTY;
  if (!outer?.length) return inner;
  const names = new Set(inner.map((p) => p.name));
  return [...outer.filter((p) => !names.has(p.name)), ...inner];
}
