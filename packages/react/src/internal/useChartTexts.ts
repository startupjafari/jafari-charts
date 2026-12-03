import { getMessages, type ChartMessages } from '@startupjafari/charts-core';
import { useMemo } from 'react';
import { useChartConfig } from '../providers/ChartProvider';
import type { BaseChartProps } from './useChartRoot';

/**
 * Locale and messages a chart will resolve (`useChartRoot` does the same), for presets that
 * need texts before they hand their props to a shared engine.
 */
export function useChartTexts(props: Pick<BaseChartProps, 'locale' | 'messages'>): {
  locale: string;
  messages: ChartMessages;
} {
  const config = useChartConfig();
  const locale = props.locale ?? config.locale ?? 'en';
  const messages = useMemo(
    () =>
      getMessages(
        locale,
        config.messages || props.messages ? { ...config.messages, ...props.messages } : undefined,
      ),
    [locale, config.messages, props.messages],
  );
  return { locale, messages };
}
