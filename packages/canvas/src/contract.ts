import type { Mark, Rect } from '@startupjafari/charts-core';

/** Turns a CSS colour canvas cannot parse (`var(--token)`, `light-dark()`) into one it can. */
export type ColorResolver = (color: string) => string;

/** Options of `MarkRenderer.render`. */
export interface RenderOptions {
  /** Clip drawing to this rectangle (CSS pixels). */
  clip?: Rect;
  /** Converts colours that canvas cannot parse (e.g. `var(--token)`). */
  resolveColor?: ColorResolver;
}

/**
 * A renderer of scene marks onto one `<canvas>`: the contract every raster renderer of
 * Jafari Charts implements (Canvas 2D, WebGL2, or your own). The chart calls `resize`
 * and then `render` whenever the marks, the size or the theme change; it never draws
 * text, axes or interaction (those stay in SVG above the canvas).
 */
export interface MarkRenderer {
  /** Sizes the drawing buffer for `width` × `height` CSS pixels at the device pixel ratio. */
  resize(width: number, height: number, devicePixelRatio?: number): void;
  /** Clears the canvas and draws `marks` in order (later marks paint over earlier ones). */
  render(marks: readonly Mark[], options?: RenderOptions): void;
  /** Clears the canvas. */
  clear(): void;
  /** Frees everything the renderer holds (GPU buffers, contexts, listeners). */
  destroy(): void;
}

/** Options the chart passes to `RendererModule.create`. */
export interface RendererCreateOptions {
  /** Upper bound for the device pixel ratio (default 2). */
  maxPixelRatio?: number;
  /** Upper bound on backing-store pixels (default 16.7M ≈ 4096²). */
  maxPixels?: number;
  /**
   * Called when the renderer can no longer draw (e.g. the WebGL context was lost). The
   * chart then switches to the Canvas 2D renderer on a fresh canvas.
   */
  onFailure?: (reason: string) => void;
}

/**
 * A renderer as a module object: pass it to a chart's `renderer` prop (or to
 * `ChartProvider`) to draw the data marks with it.
 *
 * ```ts
 * const myRenderer: RendererModule = {
 *   name: 'my-renderer',
 *   isSupported: () => typeof document !== 'undefined',
 *   create: (canvas, options) => new MyRenderer(canvas, options),
 * };
 * <LineChart renderer={myRenderer} … />
 * ```
 *
 * When `isSupported()` is false or `create` throws, the chart falls back to the Canvas 2D
 * renderer, so output is always complete.
 */
export interface RendererModule {
  /** Short name, shown in the chart's `data-jc-renderer` attribute (e.g. `'webgl'`). */
  readonly name: string;
  /** True when the renderer can run in the current environment. */
  isSupported(): boolean;
  /** Creates a renderer drawing into `canvas`. May throw; the chart then falls back to canvas. */
  create(canvas: HTMLCanvasElement, options: RendererCreateOptions): MarkRenderer;
}
