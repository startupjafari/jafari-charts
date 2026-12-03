import { bisectLeft } from '../algorithms/search';

/**
 * Carries a series onto new x positions so a data change animates point by point along x,
 * not by array index: a point whose x existed before starts from its old value, a new point
 * starts from the old line interpolated at its x (or the nearest end of the old line), so a
 * window that slides by one point moves sideways instead of every point jumping to its
 * neighbour's value. Gaps (NaN) stay gaps and simply appear at their new value.
 *
 * `fromX` and `toX` must be sorted ascending (continuous x after `sortIndices`).
 *
 * @internal
 */
export function carryValues(
  fromX: ArrayLike<number>,
  fromY: ArrayLike<number>,
  toX: ArrayLike<number>,
): Float64Array {
  const n = toX.length;
  const m = Math.min(fromX.length, fromY.length);
  const out = new Float64Array(n).fill(Number.NaN);
  if (m === 0) return out;
  if (m === n && sameValues(fromX, toX)) {
    for (let i = 0; i < n; i++) out[i] = fromY[i] as number;
    return out;
  }
  const first = fromX[0] as number;
  const last = fromX[m - 1] as number;
  for (let i = 0; i < n; i++) {
    const x = toX[i] as number;
    if (!Number.isFinite(x)) continue;
    if (x === first) out[i] = fromY[0] as number;
    else if (x === last) out[i] = fromY[m - 1] as number;
    else if (x < first) out[i] = edge(fromY, 0, 1, m);
    else if (x > last) out[i] = edge(fromY, m - 1, -1, m);
    else {
      const hi = Math.min(m - 1, bisectLeft(fromX, x, 0, m));
      const xHi = fromX[hi] as number;
      if (xHi === x) {
        out[i] = fromY[hi] as number;
        continue;
      }
      const lo = hi - 1;
      const xLo = fromX[lo] as number;
      const yLo = fromY[lo] as number;
      const yHi = fromY[hi] as number;
      const t = xHi === xLo ? 0 : (x - xLo) / (xHi - xLo);
      out[i] =
        Number.isFinite(yLo) && Number.isFinite(yHi)
          ? yLo + (yHi - yLo) * t
          : Number.isFinite(yLo)
            ? yLo
            : yHi;
    }
  }
  return out;
}

/** The first finite value walking from `start` in `step` direction (NaN when none). */
function edge(ys: ArrayLike<number>, start: number, step: 1 | -1, m: number): number {
  for (let i = start; i >= 0 && i < m; i += step) {
    const v = ys[i] as number;
    if (Number.isFinite(v)) return v;
  }
  return Number.NaN;
}

function sameValues(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false;
  return true;
}

/**
 * Carries a series onto a new list of categories by label: a category that existed keeps
 * its value, a new one starts at `enter` (0 grows a bar from the baseline; NaN appears at
 * its value). Repeated labels match in order.
 *
 * @internal
 */
export function carryCategories(
  fromLabels: readonly string[],
  fromY: ArrayLike<number>,
  toLabels: readonly string[],
  enter = Number.NaN,
): Float64Array {
  const slots = new Map<string, number[]>();
  for (let i = 0; i < Math.min(fromLabels.length, fromY.length); i++) {
    const label = fromLabels[i] as string;
    const list = slots.get(label);
    if (list) list.push(i);
    else slots.set(label, [i]);
  }
  const out = new Float64Array(toLabels.length);
  for (let i = 0; i < toLabels.length; i++) {
    const j = slots.get(toLabels[i] as string)?.shift();
    out[i] = j === undefined ? enter : (fromY[j] as number);
  }
  return out;
}
