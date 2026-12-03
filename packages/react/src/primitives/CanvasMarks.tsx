import type * as CanvasModuleNs from '@startupjafari/charts-canvas';
import type { MarkRenderer, RendererModule } from '@startupjafari/charts-canvas';
import type { Mark, Rect } from '@startupjafari/charts-core';
import { useEffect, useRef, useState } from 'react';
import { useEvent } from '../hooks/useControllableState';
import { useIsomorphicLayoutEffect } from '../internal/env';

type CanvasModule = typeof CanvasModuleNs;
type Resolver = ReturnType<CanvasModule['createColorResolver']>;

// The raster renderers are optional modules: SVG-only apps never download them, and
// canvas-only apps never download WebGL.
let canvasModule: CanvasModule | null = null;
let webglModule: RendererModule | null = null;
let canvasLoading: Promise<unknown> | null = null;
let webglLoading: Promise<unknown> | null = null;
function load(webgl: boolean): Promise<unknown> {
  canvasLoading ??= import('@startupjafari/charts-canvas').then((m) => (canvasModule = m));
  if (!webgl) return canvasLoading;
  webglLoading ??= import('@startupjafari/charts-webgl').then(
    (m) => (webglModule = m.webglRenderer),
  );
  return Promise.all([canvasLoading, webglLoading]);
}

/** Increments when the page's colour scheme may have changed (OS setting or app theme class). */
function useColorSchemeVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const bump = () => setVersion((v) => v + 1);
    const mql = window.matchMedia?.('(prefers-color-scheme: dark)');
    mql?.addEventListener?.('change', bump);
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(bump) : null;
    mo?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'data-mode', 'style'],
    });
    return () => {
      mql?.removeEventListener?.('change', bump);
      mo?.disconnect();
    };
  }, []);
  return version;
}

export interface CanvasMarksProps {
  marks: readonly Mark[];
  width: number;
  height: number;
  clip?: Rect | undefined;
  /** Changes when the theme mode changes, to re-resolve CSS variables. */
  themeKey: string;
  /** Renderer drawing the marks: `'canvas'` (default), `'webgl'` or a custom module. */
  renderer?: 'canvas' | 'webgl' | RendererModule;
  /**
   * Called when the renderer cannot draw (not supported, creation failed, context lost).
   * The parent should switch to `'canvas'`.
   */
  onFallback?: (cause: string) => void;
}

/**
 * Canvas data layer: same marks as the SVG renderer, drawn on a HiDPI canvas by the
 * Canvas 2D, WebGL2 or a custom renderer. Loads the renderer on first use and redraws
 * only when marks, size or theme change.
 *
 * @experimental Building block for new chart types: outside semver until a 1.x release
 * declares it stable, so a minor version may change it.
 */
export function CanvasMarks({
  marks,
  width,
  height,
  clip,
  themeKey,
  renderer: requested = 'canvas',
  onFallback,
}: CanvasMarksProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<MarkRenderer | null>(null);
  const resolver = useRef<Resolver | null>(null);
  const [, setLoaded] = useState(0);
  const scheme = useColorSchemeVersion();
  const fail = useEvent((cause: string) => onFallback?.(cause));
  const webgl = requested === 'webgl';
  const target: RendererModule | null =
    typeof requested === 'object'
      ? requested
      : webgl
        ? webglModule
        : (canvasModule?.canvasRenderer ?? null);
  const ready = canvasModule !== null && target !== null;

  useEffect(() => {
    if (ready) return;
    let alive = true;
    void load(webgl).then(() => alive && setLoaded((n) => n + 1));
    return () => {
      alive = false;
    };
  }, [ready, webgl]);

  useIsomorphicLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas || !ready || !canvasModule) return;
    const builtIn = target === canvasModule.canvasRenderer;
    if (!builtIn && !target.isSupported()) return fail('unsupported');
    let r: MarkRenderer;
    try {
      r = target.create(canvas, { onFailure: fail });
    } catch {
      // Canvas 2D has no fallback (no 2D context, e.g. a test environment).
      return builtIn ? undefined : fail('create-failed');
    }
    renderer.current = r;
    resolver.current = canvasModule.createColorResolver(canvas.parentElement ?? canvas);
    return () => {
      resolver.current?.dispose();
      resolver.current = null;
      renderer.current = null;
      r.destroy();
    };
  }, [ready, target]);

  useIsomorphicLayoutEffect(() => {
    resolver.current?.invalidate();
  }, [themeKey, scheme]);

  useIsomorphicLayoutEffect(() => {
    const r = renderer.current;
    if (!r) return;
    r.resize(width, height, typeof window !== 'undefined' ? window.devicePixelRatio : 1);
    r.render(marks, {
      ...(clip ? { clip } : {}),
      ...(resolver.current ? { resolveColor: resolver.current } : {}),
    });
  }, [
    ready,
    target,
    marks,
    width,
    height,
    clip?.x,
    clip?.y,
    clip?.width,
    clip?.height,
    themeKey,
    scheme,
  ]);

  return (
    <canvas
      // A canvas holds one kind of context: a new renderer gets a new element.
      key={typeof requested === 'string' ? requested : requested.name}
      ref={ref}
      className="jc-canvas"
      width={width}
      height={height}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}
