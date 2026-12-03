import type { ChartMessages } from '@startupjafari/charts-core';

/**
 * Treemap-specific strings; defaults come from the chart's `ChartMessages` (en/ru/kk).
 *
 * @deprecated Type of the deprecated `TreemapChart` `texts` prop; use `messages`
 * (`Partial<ChartMessages>`). Removed in 2.0.
 */
export type TreemapTexts = Pick<
  ChartMessages,
  'all' | 'back' | 'breadcrumb' | 'share' | 'ofParent'
>;

/** Resolves the treemap strings: chart messages, then the `texts` prop overrides. */
export function treemapTexts(
  messages: ChartMessages,
  overrides?: Partial<TreemapTexts>,
): TreemapTexts {
  const base: TreemapTexts = {
    all: messages.all,
    back: messages.back,
    breadcrumb: messages.breadcrumb,
    share: messages.share,
    ofParent: messages.ofParent,
  };
  return overrides ? { ...base, ...overrides } : base;
}
