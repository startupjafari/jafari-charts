/**
 * @startupjafari/charts-webgl — WebGL2 renderer for Jafari Charts scenes (GPU lines,
 * areas, bars and symbols; Canvas 2D fallback for anything else). Loaded lazily by
 * `renderer="webgl"`; implements the `RendererModule` contract of `@startupjafari/charts-canvas`.
 */
export {
  WebGLRenderer,
  webglRenderer,
  getWebGLSupport,
  type WebGLRendererOptions,
  type WebGLFrameStats,
  type WebGLSupport,
} from './renderer';
