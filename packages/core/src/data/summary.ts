/**
 * Summaries of large columns whose values never change once written: block extents for
 * range minimum/maximum queries. A column (`Float64Array`, often a view) qualifies when its
 * buffer was registered with `markAppendOnly`; the engine registers the columns it reads
 * from data rows and the stacks it computes, which it never writes to afterwards. Anything
 * else is scanned as usual, so a caller that reuses its own arrays is never served stale
 * values.
 */

const appendOnly = new WeakSet<ArrayBufferLike>();

/**
 * Declares that the values written to `buffer` never change: it may only receive new
 * values after the ones already handed out (append). Summaries of such buffers are kept
 * and extended instead of recomputed.
 *
 * @internal
 */
export function markAppendOnly(buffer: ArrayBufferLike): void {
  appendOnly.add(buffer);
}

/** @internal */
export function isAppendOnly(values: ArrayLike<number>): values is Float64Array {
  return values instanceof Float64Array && appendOnly.has(values.buffer);
}

/** Positions per block: summaries cost 2 × 8 bytes per block (0.2 % of the column). */
const BLOCK = 1024;

interface Summary {
  min: Float64Array;
  max: Float64Array;
  /** 1 once a block's extent is known. */
  done: Uint8Array;
}
const summaries = new WeakMap<ArrayBufferLike, Summary>();

function summaryOf(buffer: ArrayBufferLike): Summary {
  let s = summaries.get(buffer);
  if (!s) {
    const blocks = Math.ceil(buffer.byteLength / 8 / BLOCK);
    s = {
      min: new Float64Array(blocks),
      max: new Float64Array(blocks),
      done: new Uint8Array(blocks),
    };
    summaries.set(buffer, s);
  }
  return s;
}

/** Extent of the finite values in `[from, to]` of `values` (no summaries). */
function scan(values: ArrayLike<number>, from: number, to: number, out: [number, number]): void {
  let min = out[0];
  let max = out[1];
  for (let p = from; p <= to; p++) {
    const v = values[p] as number;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  out[0] = min;
  out[1] = max;
}

/**
 * Extends `out` (`[min, max]`) by the finite values of `values[from..to]` (inclusive).
 * O(to − from) for ordinary arrays; for append-only columns, whole blocks of 1 024 values
 * come from their kept extents, so a range of a million values costs about a thousand
 * steps once the blocks are known.
 *
 * @internal
 */
export function extendExtent(
  values: ArrayLike<number>,
  from: number,
  to: number,
  out: [number, number],
): void {
  if (to < from) return;
  if (to - from < 2 * BLOCK || !isAppendOnly(values)) {
    scan(values, from, to, out);
    return;
  }
  // Blocks are aligned to positions in the buffer, so every view of it shares them.
  const base = values.byteOffset / 8;
  const firstFull = Math.ceil((base + from) / BLOCK);
  const lastFull = Math.floor((base + to + 1) / BLOCK) - 1;
  scan(values, from, firstFull * BLOCK - base - 1, out);
  const s = summaryOf(values.buffer);
  const all = new Float64Array(values.buffer);
  for (let b = firstFull; b <= lastFull; b++) {
    if (!s.done[b]) {
      const block: [number, number] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
      scan(all, b * BLOCK, b * BLOCK + BLOCK - 1, block);
      s.min[b] = block[0];
      s.max[b] = block[1];
      s.done[b] = 1;
    }
    if ((s.min[b] as number) < out[0]) out[0] = s.min[b] as number;
    if ((s.max[b] as number) > out[1]) out[1] = s.max[b] as number;
  }
  scan(values, (lastFull + 1) * BLOCK - base, to, out);
}
