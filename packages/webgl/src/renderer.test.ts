import { areaGradient, type Mark } from '@startupjafari/charts-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CAP_SEGMENTS, parseDash } from './geometry';
import { WebGLRenderer, webglRenderer } from './renderer';
import { fake2d, mockCanvas } from './test/mockGL';

const capsuleVertices = (2 + CAP_SEGMENTS * 2) * 3;

const bars = (n: number, fill = '#3b82f6'): Mark[] =>
  Array.from({ length: n }, (_, i) => ({
    type: 'rect',
    key: `b${i}`,
    x: i * 2,
    y: 10,
    width: 1,
    height: 10,
    fill,
  }));

const line = (n: number, extra: Partial<Mark> = {}): Mark =>
  ({
    type: 'line',
    key: 'l',
    xs: Float64Array.from({ length: n }, (_, i) => i * 10),
    ys: Float64Array.from({ length: n }, (_, i) => (i % 2) * 20),
    curve: 'linear',
    stroke: '#ef4444',
    strokeWidth: 2,
    ...extra,
  }) as Mark;

function setup() {
  const m = mockCanvas();
  const r = new WebGLRenderer(m.canvas);
  r.resize(200, 100, 1);
  m.calls.length = 0;
  return { ...m, r };
}

const draws = (names: string[]) =>
  names.filter((n) => n === 'drawArrays' || n === 'drawArraysInstanced');

afterEach(() => vi.unstubAllGlobals());

describe('WebGLRenderer', () => {
  it('sizes the drawing buffer for HiDPI with the same caps as canvas', () => {
    const { canvas, r } = setup();
    r.resize(400, 300, 3);
    expect(r.pixelRatio).toBe(2);
    expect([canvas.width, canvas.height]).toEqual([800, 600]);
    expect(canvas.style.width).toBe('400px');
  });

  it('fails to construct without WebGL2 or a stencil buffer', () => {
    const none = { getContext: () => null } as unknown as HTMLCanvasElement;
    expect(() => new WebGLRenderer(none)).toThrow(/WebGL2/);
    expect(() => new WebGLRenderer(mockCanvas({ stencil: false }).canvas)).toThrow(/stencil/);
  });

  it('draws a same-style bar batch with one stencil pass and one cover', () => {
    const { r, names } = setup();
    r.render(bars(1000));
    expect(r.stats).toMatchObject({ gpuMarks: 1000, canvasMarks: 0, drawCalls: 2 });
    expect(draws(names())).toEqual(['drawArrays', 'drawArrays']);
  });

  it('reuses GPU buffers between frames and grows them only when needed', () => {
    const { r, calls } = setup();
    r.render(bars(100));
    const first = r.stats.bufferAllocations;
    expect(first).toBeGreaterThan(0);
    calls.length = 0;
    r.render(bars(100, '#22c55e'));
    expect(r.stats.bufferAllocations).toBe(0);
    expect(calls.filter((c) => c[0] === 'bufferData')).toHaveLength(0);
    expect(calls.filter((c) => c[0] === 'bufferSubData').length).toBeGreaterThan(0);
    r.render(bars(20_000));
    expect(r.stats.bufferAllocations).toBe(1);
  });

  it('strokes lines as instanced capsules, one per segment, skipping gaps', () => {
    const { r, calls } = setup();
    const l = line(6);
    if (l.type === 'line') l.ys[3] = Number.NaN; // two runs: 0–2 and 4–5
    r.render([l]);
    const inst = calls.find((c) => c[0] === 'drawArraysInstanced');
    expect(inst?.slice(2)).toEqual([0, capsuleVertices, 3]);
    // Stencil replace for the stroke so overlaps at joins are painted once.
    expect(calls).toContainEqual(['stencilOp', 'GL_KEEP', 'GL_KEEP', 'GL_REPLACE']);
    const half = calls.find(
      (c) => c[0] === 'uniform1f' && (c[1] as { uniform: string }).uniform === 'u_half',
    );
    expect(half?.[2]).toBe(1);
  });

  it('splits dashed strokes into dash segments', () => {
    const { r, calls } = setup();
    const flat = line(2, { dash: '4 6' });
    if (flat.type === 'line') flat.ys[1] = 0;
    r.render([flat]); // 10 px → one dash of 4 px
    expect(calls.find((c) => c[0] === 'drawArraysInstanced')?.[4]).toBe(1);
    expect(parseDash('3')).toEqual([3, 3]);
    expect(parseDash('0 0')).toBeNull();
    expect(parseDash('2 -1')).toBeNull();
  });

  const dots = (extra: Partial<Mark> = {}): Mark =>
    ({
      type: 'symbol',
      key: 's',
      xs: Float64Array.from({ length: 130 }, (_, i) => (i === 2 ? Number.NaN : i)),
      ys: Float64Array.from({ length: 130 }, () => 20),
      size: 8,
      shape: 'circle',
      fill: '#3b82f6',
      stroke: '#ffffff',
      strokeWidth: 1,
      ...extra,
    }) as Mark;

  it('instances opaque ringed symbols in two draws, depth-layered like canvas chunks', () => {
    const { r, calls, names } = setup();
    r.render([dots()]);
    const inst = calls.filter((c) => c[0] === 'drawArraysInstanced');
    // Ring (dilated symbol) and fill: one template, 129 finite points each.
    expect(inst).toHaveLength(2);
    expect(inst[0]?.[3]).toBe(inst[1]?.[3]);
    expect(inst.map((c) => c[4])).toEqual([129, 129]);
    expect(draws(names())).toEqual(['drawArraysInstanced', 'drawArraysInstanced']);
    expect(calls).toContainEqual(['enable', 'GL_DEPTH_TEST']);
    // 130 points = 3 chunks of 64 → 6 layers (ring + fill per chunk).
    const layers = calls.find(
      (c) => c[0] === 'uniform1f' && (c[1] as { uniform: string }).uniform === 'u_layers' && c[2],
    );
    expect(layers?.[2]).toBe(6);
  });

  it('strokes translucent rings as capsules before a stencil-covered fill', () => {
    const { r, calls, names } = setup();
    r.render([dots({ fillOpacity: 0.5 })]);
    const inst = calls.filter((c) => c[0] === 'drawArraysInstanced');
    expect(inst[0]?.[3]).toBe(capsuleVertices);
    expect(inst[1]?.[4]).toBe(129);
    expect(draws(names())).toEqual([
      'drawArraysInstanced',
      'drawArrays',
      'drawArraysInstanced',
      'drawArrays',
    ]);
  });

  it('fills with nonzero winding in the stencil and covers with the paint', () => {
    const { r, calls } = setup();
    r.render([
      {
        type: 'area',
        key: 'a',
        xs: Float64Array.from([0, 50, 100]),
        y1s: Float64Array.from([10, 30, 20]),
        y0s: 90,
        curve: 'linear',
        fill: 'rgb(255, 0, 0)',
        fillOpacity: 0.5,
        opacity: 0.5,
      },
    ]);
    expect(calls).toContainEqual([
      'stencilOpSeparate',
      'GL_FRONT',
      'GL_KEEP',
      'GL_KEEP',
      'GL_INCR_WRAP',
    ]);
    expect(calls).toContainEqual([
      'stencilOpSeparate',
      'GL_BACK',
      'GL_KEEP',
      'GL_KEEP',
      'GL_DECR_WRAP',
    ]);
    expect(calls).toContainEqual(['stencilFunc', 'GL_NOTEQUAL', 0, 0xff]);
    const color = calls.find((c) => c[0] === 'uniform4f');
    expect(color?.slice(2)).toEqual([1, 0, 0, 1]);
    const alpha = calls.find(
      (c) => c[0] === 'uniform1f' && (c[1] as { uniform: string }).uniform === 'u_alpha',
    );
    expect(alpha?.[2]).toBe(0.25);
  });

  it('draws gradients of up to eight stops on the GPU, resolving CSS variables', () => {
    const { r, calls } = setup();
    const resolveColor = vi.fn((c: string) => (c === 'var(--jc-series-1)' ? '#0000ff' : c));
    r.render(
      [
        {
          type: 'area',
          key: 'a',
          xs: Float64Array.from([0, 100]),
          y1s: Float64Array.from([10, 20]),
          y0s: 90,
          curve: 'linear',
          fill: areaGradient('var(--jc-series-1)', 10, 90, 90),
        },
      ],
      { resolveColor },
    );
    expect(resolveColor).toHaveBeenCalledWith('var(--jc-series-1)');
    expect(r.stats.canvasMarks).toBe(0);
    const paint = calls.find(
      (c) => c[0] === 'uniform1i' && (c[1] as { uniform: string }).uniform === 'u_paint',
    );
    expect(paint?.[2]).toBe(1);
    const colors = calls.find((c) => c[0] === 'uniform4fv')?.[2] as Float32Array;
    expect(Array.from(colors.slice(0, 4))).toEqual([0, 0, 1, expect.closeTo(0.24, 5)]);
  });

  it('draws what the GPU path cannot (many-stop gradients) on a canvas layer, in order', () => {
    const { ctx, calls: ctxCalls } = fake2d();
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        width = 1;
        height = 1;
        getContext() {
          return ctx;
        }
      },
    );
    const { r, names } = setup();
    const stops = Array.from({ length: 10 }, (_, i) => ({
      offset: i / 9,
      color: '#f00',
      opacity: 1,
    }));
    const many: Mark = {
      type: 'rect',
      key: 'g',
      x: 0,
      y: 0,
      width: 50,
      height: 50,
      fill: { type: 'linear-gradient', x1: 0, y1: 0, x2: 0, y2: 50, stops },
    };
    r.render([...bars(3), many, { ...many, key: 'g2' }, ...bars(2, '#000')]);
    expect(r.stats).toMatchObject({ gpuMarks: 5, canvasMarks: 2, canvasLayers: 1 });
    expect(ctxCalls).toContain('fill');
    const order = names().filter((n) => n === 'texImage2D' || n === 'drawArrays');
    // bars (stencil + cover), canvas layer (upload + quad), bars (stencil + cover).
    expect(order).toEqual([
      'drawArrays',
      'drawArrays',
      'texImage2D',
      'drawArrays',
      'drawArrays',
      'drawArrays',
    ]);
  });

  it('clips with a scissor rectangle in device pixels', () => {
    const { r, calls } = setup();
    r.resize(200, 100, 2);
    r.render(bars(2), { clip: { x: 10, y: 5, width: 100, height: 50 } });
    expect(calls).toContainEqual(['scissor', 20, 200 - 110, 200, 100]);
  });

  it('reports context loss, stops drawing, and redraws after a restore', () => {
    const m = mockCanvas();
    const onFailure = vi.fn();
    const r = new WebGLRenderer(m.canvas, { onFailure });
    r.resize(100, 100, 1);
    r.render(bars(2));
    const event = m.fire('webglcontextlost');
    expect(event.prevented).toBe(true);
    expect(onFailure).toHaveBeenCalledWith('context-lost');
    m.calls.length = 0;
    r.render(bars(3));
    expect(draws(m.names())).toHaveLength(0);
    m.fire('webglcontextrestored');
    expect(m.names()).toContain('linkProgram');
    expect(draws(m.names())).toHaveLength(2);
  });

  it('frees GPU resources and listeners on destroy', () => {
    const { r, names, listeners } = setup();
    r.render(bars(2));
    r.destroy();
    const n = names();
    expect(n.filter((x) => x === 'deleteBuffer')).toHaveLength(5);
    expect(n).toContain('deleteTexture');
    expect(n).toContain('deleteVertexArray');
    expect(n).toContain('deleteProgram');
    expect(listeners.get('webglcontextlost')?.size).toBe(0);
  });

  it('is a RendererModule that reports support from a real probe', () => {
    expect(webglRenderer.name).toBe('webgl');
    // jsdom has no WebGL2.
    expect(webglRenderer.isSupported()).toBe(false);
    const m = mockCanvas();
    expect(webglRenderer.create(m.canvas, {})).toBeInstanceOf(WebGLRenderer);
  });
});
