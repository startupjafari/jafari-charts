import type { ChartMessages, EasingFunction, EasingName, Locale } from '@startupjafari/charts-core';
import type { ThemeInput } from '@startupjafari/charts-themes';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { mergePlugins } from '../plugins/merge';
import type { ChartPlugin } from '../plugins/types';

/**
 * Renderer of the data marks: `'svg'` (default), `'canvas'` (loaded lazily), or `'auto'`
 * (canvas only above a per-chart point count where it was measured to be faster).
 */
export type Renderer = 'svg' | 'canvas' | 'auto';

/** Animation settings (`animation` prop of charts and `ChartProvider`). */
export interface AnimationOptions {
  /** Animate marks in on first render (client-side mounts only). Default true. */
  initial?: boolean;
  /** Duration of data transitions, ms. Default 200. */
  duration?: number;
  /** Easing name or function `(t: 0–1) => 0–1`. Default `'cubicOut'`. */
  easing?: EasingName | EasingFunction;
  /** Skip transitions for scenes with more points than this. Default 4000. */
  maxComplexity?: number;
}

/** App-wide defaults; every chart prop overrides the matching provider value. */
export interface ChartConfig {
  /** Default locale ("en", "ru", "kk" or any BCP 47 tag). */
  locale?: Locale;
  /** Default theme (`'auto'` when unset). */
  theme?: ThemeInput;
  /** Default animation: `false` disables it, an object tunes it. */
  animation?: boolean | AnimationOptions;
  /** Default renderer (`'svg'` when unset). */
  renderer?: Renderer;
  /** Overrides of built-in strings; merged with those of an outer provider. */
  messages?: Partial<ChartMessages>;
  /** Inject the stylesheet automatically (default true). Disable when importing `styles.css`. */
  injectStyles?: boolean;
  /**
   * Plugins of every chart below; added to those of outer providers. A chart's own
   * `plugins` (or an inner provider's) replace a plugin with the same name.
   *
   * @experimental The plugin API is outside semver until a 1.x release declares it stable.
   */
  plugins?: readonly ChartPlugin[];
}

const ChartConfigContext = createContext<ChartConfig>({});

/** Props of `ChartProvider`: the defaults plus the subtree they apply to. */
export interface ChartProviderProps extends ChartConfig {
  /** Charts (anywhere) below receive these defaults. */
  children?: ReactNode;
}

/**
 * Sets defaults for all charts below it.
 *
 * ```tsx
 * <ChartProvider locale="ru" theme="auto" animation={{ duration: 160 }}>
 *   <App />
 * </ChartProvider>
 * ```
 */
export function ChartProvider({
  children,
  locale,
  theme,
  animation,
  renderer,
  messages,
  injectStyles,
  plugins,
}: ChartProviderProps) {
  const parent = useContext(ChartConfigContext);
  const value = useMemo<ChartConfig>(
    () => ({
      ...parent,
      ...(locale !== undefined ? { locale } : {}),
      ...(theme !== undefined ? { theme } : {}),
      ...(animation !== undefined ? { animation } : {}),
      ...(renderer !== undefined ? { renderer } : {}),
      ...(messages !== undefined ? { messages: { ...parent.messages, ...messages } } : {}),
      ...(injectStyles !== undefined ? { injectStyles } : {}),
      ...(plugins !== undefined ? { plugins: mergePlugins(parent.plugins, plugins) } : {}),
    }),
    [parent, locale, theme, animation, renderer, messages, injectStyles, plugins],
  );
  return <ChartConfigContext.Provider value={value}>{children}</ChartConfigContext.Provider>;
}

/** The merged configuration of the surrounding `ChartProvider`s (`{}` without one). */
export function useChartConfig(): ChartConfig {
  return useContext(ChartConfigContext);
}
