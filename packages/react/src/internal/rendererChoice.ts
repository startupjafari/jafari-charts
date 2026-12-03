import type { RendererModule } from '@startupjafari/charts-canvas';
import { useCallback, useState, useSyncExternalStore } from 'react';
import type { RendererInput } from '../providers/ChartProvider';

/**
 * Scene complexity (points, see `markComplexity`) above which `renderer="auto"` draws
 * with WebGL2 when the GPU is hardware-accelerated. Measured: ARCHITECTURE.md §7.
 */
export const WEBGL_THRESHOLD = 50_000;

/** What draws the data marks of a chart, and why. */
export interface RendererDecision {
  /** Name of the renderer in use: `'svg'`, `'canvas'`, `'webgl'` or a custom module's name. */
  name: string;
  /** Renderer of the canvas layer, or null for SVG. */
  raster: 'canvas' | 'webgl' | RendererModule | null;
  /**
   * `requested` (the prop or provider asked for it), `auto` (picked by scene size),
   * `auto:no-gpu` (large enough for WebGL, but no hardware WebGL2) or `fallback:<cause>`
   * (the requested renderer could not draw: `unsupported`, `create-failed`, `context-lost`).
   */
  reason: string;
  /** Called by the canvas layer when its renderer cannot draw: switches to Canvas 2D. */
  fallback: (cause: string) => void;
}

let gpu: boolean | undefined;
/**
 * Hardware WebGL2: no major performance caveat and no software rasteriser by name
 * (Chromium's SwiftShader through ANGLE/Vulkan passes the caveat check). Probed once.
 */
function hasFastWebGL(): boolean {
  if (gpu === undefined) {
    gpu = false;
    try {
      const gl = document
        .createElement('canvas')
        .getContext('webgl2', { failIfMajorPerformanceCaveat: true });
      if (gl) {
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        gpu = !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      // WebGL disabled
    }
  }
  return gpu;
}

const subscribe = () => () => {};
const serverSnapshot = () => false;

/**
 * Picks the renderer of the data marks. `'auto'`: WebGL above `webglThreshold` points when
 * the GPU is fast, Canvas above `canvasThreshold`, SVG otherwise. Explicit choices are kept;
 * a raster renderer that fails falls back to Canvas 2D. Server rendering and hydration
 * never assume WebGL (the client upgrades after hydration).
 */
export function useRendererDecision(
  requested: RendererInput,
  complexity: number,
  canvasThreshold = Number.POSITIVE_INFINITY,
  webglThreshold = WEBGL_THRESHOLD,
): RendererDecision {
  const [failure, setFailure] = useState<{ for: RendererInput; cause: string } | null>(null);
  const wantsGpu = requested === 'auto' && complexity > webglThreshold;
  const fast = useSyncExternalStore(subscribe, () => wantsGpu && hasFastWebGL(), serverSnapshot);
  const fallback = useCallback(
    (cause: string) => setFailure({ for: requested, cause }),
    [requested],
  );
  let raster: RendererDecision['raster'];
  let reason = 'requested';
  if (requested === 'auto') {
    raster = fast ? 'webgl' : complexity > canvasThreshold ? 'canvas' : null;
    reason = wantsGpu && !fast ? 'auto:no-gpu' : 'auto';
  } else raster = requested === 'svg' ? null : requested;
  if (raster && raster !== 'canvas' && failure?.for === requested) {
    raster = 'canvas';
    reason = `fallback:${failure.cause}`;
  }
  const name = raster === null ? 'svg' : typeof raster === 'string' ? raster : raster.name;
  return { name, raster, reason, fallback };
}
