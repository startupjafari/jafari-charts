import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

/** Wide-screen column classes, written out in full so Tailwind generates them. */
const WIDE_COLUMNS = { 3: 'xl:grid-cols-3', 4: 'xl:grid-cols-4', 5: 'xl:grid-cols-5' } as const;

/**
 * The number of columns (3–5) that leaves the fewest empty cells in the last row; on a
 * tie the wider row wins. 10 cards → 5, 6 → 3, 4 → 4, 8 → 4, 9 → 3.
 */
export function balancedColumns(count: number): 3 | 4 | 5 {
  let best: 3 | 4 | 5 = 4;
  let bestGap = Infinity;
  for (const n of [5, 4, 3] as const) {
    const gap = (n - (count % n)) % n;
    if (gap < bestGap) {
      best = n;
      bestGap = gap;
    }
  }
  return best;
}

/**
 * A card grid whose rows come out full: one column on phones, two from `sm` (even counts
 * fill every row), and on wide screens the column count that divides the cards best — so a
 * catalogue never ends on a lone card next to empty space.
 */
export function BalancedGrid({
  count,
  className,
  children,
}: {
  count: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-4 sm:grid-cols-2',
        WIDE_COLUMNS[balancedColumns(count)],
        className,
      )}
    >
      {children}
    </div>
  );
}
