import {
  createStore,
  getMessages,
  resolveEasing,
  type ChartMessages,
  type EasingFunction,
  type Locale,
  type Store,
} from '@startupjafari/charts-core';
import {
  normalizeTheme,
  themeInlineVars,
  themeScopedCss,
  type ThemeInput,
} from '@startupjafari/charts-themes';
import {
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { useElementWidth } from '../hooks/useElementWidth';
import { useIsClientMount, useReducedMotion } from '../hooks/useReducedMotion';
import type { ChartPlugin } from '../plugins/types';
import type { InteractionState } from '../providers/ChartContext';
import {
  useChartConfig,
  type AnimationOptions,
  type RendererInput,
} from '../providers/ChartProvider';

/** Props shared by every chart. All are optional. */
export interface BaseChartProps {
  /** Height of the chart surface including axes, px (the legend is added below). */
  height?: number;
  /** Fixed width, px. Omit to fill the container and follow resizes. */
  width?: number;
  /** Width assumed for server rendering before the container is measured. */
  initialWidth?: number;
  /**
   * `'auto'` (default: follows the host app's `.dark` class or `color-scheme`), `'light'`,
   * `'dark'`, or a theme from `createTheme()`. Overrides `ChartProvider`.
   */
  theme?: ThemeInput;
  /** BCP 47 locale for numbers, dates and built-in texts ("en", "ru", "kk"…). */
  locale?: Locale;
  /** Overrides of built-in strings (legend, tooltip, states, accessibility, chart-specific texts). */
  messages?: Partial<ChartMessages>;
  /** `false` disables all animation; an object tunes it. */
  animation?: boolean | AnimationOptions;
  /**
   * Renderer of the data marks (default `'svg'`): `'svg'`, `'canvas'`, `'webgl'`, `'auto'`
   * or a custom `RendererModule`. See `Renderer`.
   */
  renderer?: RendererInput;
  /** Class name added to the chart's root element. */
  className?: string;
  /** Inline style of the chart's root element. */
  style?: CSSProperties;
  /**
   * Id of the chart: prefixes generated element ids (gradients, clip paths). Default: a
   * stable id from `useId()`.
   */
  id?: string;
  /** Accessible name of the chart. */
  title?: string;
  /** Extra accessible description. */
  description?: string;
  /** Keeps the previous render dimmed while new data loads (or shows a placeholder without data). */
  loading?: boolean;
  /** Error state: `true` for the default message or a custom node. */
  error?: boolean | ReactNode;
  /** Shows a retry button in the error state and is called when it is pressed. */
  onRetry?: () => void;
  /** Content of the empty state (default: the localised "No data"). */
  emptyMessage?: ReactNode;
  /** Render a visually hidden data table (default: when ≤ 60 rows). Number = row limit. */
  accessibilityTable?: boolean | number;
  /**
   * Plugins: extra layers and interaction observers (see `ChartPlugin`). Added to the
   * plugins of `ChartProvider`; a plugin here replaces a provider plugin with the same name.
   *
   * @experimental The plugin API is outside semver until a 1.x release declares it stable.
   */
  plugins?: readonly ChartPlugin[];
}

/** Animation settings after merging the chart prop, the provider and reduced motion. */
export interface ResolvedAnimation {
  /** False when animation is disabled or the user prefers reduced motion. */
  enabled: boolean;
  /** Animate marks in on the first render (false during hydration). */
  initial: boolean;
  /** Duration of data transitions, ms. */
  duration: number;
  easing: EasingFunction;
  /** Scenes with more points than this are not animated. */
  maxComplexity: number;
}

/**
 * What `useChartRoot` resolves for a chart: size, locale, texts, theme and the store.
 *
 * @experimental Building block for new chart types: outside semver until a 1.x release
 * declares it stable, so a minor version may change it.
 */
export interface ChartRoot {
  /** Attach to the chart's root element: its width is measured from it. */
  ref: RefObject<HTMLDivElement | null>;
  /** Chart id (the `id` prop or a generated one). */
  id: string;
  /** Surface width, px: the fixed `width`, the measured width or `initialWidth`. */
  width: number;
  /** Surface height, px. */
  height: number;
  /** True once the real width is known (or fixed). */
  ready: boolean;
  /** Resolved locale (prop, provider, then `'en'`). */
  locale: string;
  /** Built-in strings for the locale with the provider and prop overrides applied. */
  messages: ChartMessages;
  /** Resolved animation settings. */
  animation: ResolvedAnimation;
  /** Interaction store of this chart (active item, pointer, highlight, brush). */
  store: Store<InteractionState>;
  /** Mode of the resolved theme. */
  themeMode: 'light' | 'dark' | 'auto';
  /** Inline CSS variables of a custom theme (`undefined` without overrides). */
  themeStyle: Record<string, string> | undefined;
  /** Scoped CSS for per-mode overrides of an `auto` theme (empty when not needed). */
  themeCss: string;
  /** Requested renderer (`'auto'` is decided by `ChartView` from the scene size). */
  renderer: RendererInput;
  /** True when the user prefers reduced motion. */
  reducedMotion: boolean;
}

export function createInteractionStore(): Store<InteractionState> {
  return createStore<InteractionState>({
    active: null,
    source: null,
    pointer: null,
    highlight: null,
    brush: null,
    announcement: null,
  });
}

/**
 * Resolves the shared chart state for a new chart type: size (measured), locale, messages,
 * animation, theme and the interaction store. Pass the result to `ChartView` as `root`.
 *
 * @experimental Building block for new chart types: outside semver until a 1.x release
 * declares it stable, so a minor version may change it.
 */
export function useChartRoot(props: BaseChartProps, defaults: { height: number }): ChartRoot {
  const config = useChartConfig();
  const ref = useRef<HTMLDivElement | null>(null);
  const measured = useElementWidth(ref, props.width === undefined);
  const width = props.width ?? measured ?? props.initialWidth ?? 640;
  const ready = props.width !== undefined || measured !== null;
  const height = props.height ?? defaults.height;
  const locale = props.locale ?? config.locale ?? 'en';
  const messages = useMemo(
    () =>
      getMessages(
        locale,
        config.messages || props.messages ? { ...config.messages, ...props.messages } : undefined,
      ),
    [locale, config.messages, props.messages],
  );
  const reducedMotion = useReducedMotion();
  const clientMount = useIsClientMount();
  const anim = props.animation ?? config.animation ?? true;
  const animOpts: AnimationOptions = typeof anim === 'object' ? anim : {};
  const animation: ResolvedAnimation = {
    enabled: anim !== false && !reducedMotion,
    initial: (animOpts.initial ?? true) && clientMount,
    duration: animOpts.duration ?? 200,
    easing: resolveEasing(animOpts.easing),
    maxComplexity: animOpts.maxComplexity ?? 4000,
  };
  const reactId = useId();
  const id = props.id ?? `jc${reactId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const [store] = useState(createInteractionStore);
  const themeInput = props.theme ?? config.theme ?? 'auto';
  const theme = normalizeTheme(themeInput);
  return {
    ref,
    id,
    width,
    height,
    ready,
    locale,
    messages,
    animation,
    store,
    themeMode: theme.mode,
    themeStyle: themeInlineVars(themeInput),
    themeCss: themeScopedCss(themeInput, id),
    renderer: props.renderer ?? config.renderer ?? 'svg',
    reducedMotion,
  };
}
