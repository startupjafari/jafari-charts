import {
  CanvasRenderer,
  type ColorResolver,
  type MarkRenderer,
  type RenderOptions,
  type RendererCreateOptions,
  type RendererModule,
} from '@startupjafari/charts-canvas';
import {
  drawMark,
  isStrokeMark,
  type LinearGradientPaint,
  type Mark,
  type MarkStyle,
  type SymbolMark,
} from '@startupjafari/charts-core';
import { styleKey } from '@startupjafari/charts-core/internal';
import { toRGBA, type RGBA } from './color';
import {
  Arena,
  Bounds,
  capsuleTemplate,
  parseDash,
  symbolTemplate,
  writeFans,
  writeSegments,
} from './geometry';
import { FlattenSink } from './path';
import {
  FRAGMENT,
  KIND_PATH,
  KIND_SEGMENT,
  KIND_SYMBOL,
  MAX_STOPS,
  PAINT_GRADIENT,
  PAINT_SOLID,
  PAINT_TEXTURE,
  VERTEX,
} from './shaders';

/** Options of the `WebGLRenderer` constructor. */
export interface WebGLRendererOptions extends RendererCreateOptions {
  /** Multisample antialiasing of the drawing buffer (default true). */
  antialias?: boolean;
}

/** What the last `render` call did (for debugging and tests). */
export interface WebGLFrameStats {
  /** Draw calls issued (stencil and cover passes counted separately). */
  drawCalls: number;
  /** Marks drawn on the GPU. */
  gpuMarks: number;
  /** Marks drawn by the Canvas 2D fallback layer (and composited in order). */
  canvasMarks: number;
  /** Times the fallback layer was uploaded as a texture. */
  canvasLayers: number;
  /** GPU buffer (re)allocations; 0 when the previous frame's buffers were large enough. */
  bufferAllocations: number;
}

interface Paint {
  /** Opacity multiplied into the colour alpha. */
  alpha: number;
  color: RGBA;
  gradient: {
    g0: [number, number];
    gd: [number, number];
    offsets: number[];
    colors: RGBA[];
  } | null;
}

type Command =
  | { op: 'fill'; first: number; count: number; cover: number; paint: Paint }
  | { op: 'stroke'; first: number; count: number; half: number; cover: number; paint: Paint }
  | {
      op: 'symbols';
      template: number;
      vertices: number;
      first: number;
      count: number;
      cover: number;
      paint: Paint;
      /** Depth layers of an opaque ringed batch (0: stencil union, no layering). */
      layers: number;
      /** Ring instances (dilated symbols under each point) of a layered batch. */
      ring: { first: number; paint: Paint } | null;
    }
  | { op: 'canvas'; marks: Mark[] };

const CAPSULE = capsuleTemplate();
const CAPSULE_VERTICES = CAPSULE.length / 3;
const noResolve: ColorResolver = (c) => c;
/** Points per canvas symbol batch (the canvas renderer's MAX_BATCH): the ring layering unit. */
const CHUNK = 64;

/** True when a paint covers what is under it completely. */
const opaque = (p: Paint) => !p.gradient && p.alpha >= 1 && p.color[3] >= 1;

interface Resources {
  program: WebGLProgram;
  vao: WebGLVertexArrayObject;
  capsule: WebGLBuffer;
  path: WebGLBuffer;
  segments: WebGLBuffer;
  symbols: WebGLBuffer;
  templates: WebGLBuffer;
  texture: WebGLTexture;
  capacity: Map<WebGLBuffer, number>;
  u: Record<string, WebGLUniformLocation | null>;
}

const UNIFORMS = [
  'u_kind',
  'u_size',
  'u_half',
  'u_paint',
  'u_color',
  'u_alpha',
  'u_g0',
  'u_gd',
  'u_stops',
  'u_offsets',
  'u_colors',
  'u_tex',
  'u_layers',
] as const;

/**
 * WebGL2 renderer of scene marks. Lines, areas, rects, arcs, polygons, rules and symbol
 * batches are drawn on the GPU from typed arrays: shapes are flattened by the same core
 * geometry as SVG and Canvas, filled with a stencil pass (nonzero winding, exactly canvas
 * `fill()`) and stroked as instanced capsules (round joins and caps). Vertex buffers are
 * kept and only grown between frames. Marks it cannot draw (gradients with more than eight
 * stops, unknown mark types) are drawn by a Canvas 2D layer and composited in paint order,
 * so the output is always complete.
 */
export class WebGLRenderer implements MarkRenderer {
  readonly canvas: HTMLCanvasElement | OffscreenCanvas;
  readonly gl: WebGL2RenderingContext;
  /** Statistics of the last frame. */
  readonly stats: WebGLFrameStats = {
    drawCalls: 0,
    gpuMarks: 0,
    canvasMarks: 0,
    canvasLayers: 0,
    bufferAllocations: 0,
  };
  private res: Resources | null = null;
  private width = 0;
  private height = 0;
  private ratio = 1;
  private readonly maxPixelRatio: number;
  private readonly maxPixels: number;
  private readonly onFailure: ((reason: string) => void) | undefined;
  private lost = false;
  /** The drawing buffer has a depth buffer (layered symbol rings). */
  private readonly depth: boolean;
  private last: { marks: readonly Mark[]; options: RenderOptions } | null = null;
  private fallback: CanvasRenderer | null = null;
  private readonly sink = new FlattenSink();
  private readonly pathArena = new Arena();
  private readonly segArena = new Arena();
  private readonly symArena = new Arena();
  private readonly tplArena = new Arena(256);
  private readonly onLost = (e: Event) => {
    e.preventDefault(); // allows the browser to restore the context
    this.lost = true;
    this.res = null;
    this.onFailure?.('context-lost');
  };
  private readonly onRestored = () => {
    this.lost = false;
    this.init();
    if (this.last) this.render(this.last.marks, this.last.options);
  };

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, options: WebGLRendererOptions = {}) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: options.antialias ?? true,
      stencil: true,
      depth: true,
      // Exports and drill-down snapshots read the pixels after the frame.
      preserveDrawingBuffer: true,
    }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('WebGL2 is not available');
    const attributes = gl.getContextAttributes();
    if (attributes?.stencil === false) throw new Error('No stencil buffer');
    this.depth = attributes?.depth !== false;
    this.canvas = canvas;
    this.gl = gl;
    this.maxPixelRatio = options.maxPixelRatio ?? 2;
    this.maxPixels = options.maxPixels ?? 4096 * 4096;
    this.onFailure = options.onFailure;
    canvas.addEventListener('webglcontextlost', this.onLost as EventListener);
    canvas.addEventListener('webglcontextrestored', this.onRestored as EventListener);
    this.init();
  }

  /** Effective pixel ratio after caps. */
  get pixelRatio(): number {
    return this.ratio;
  }

  /** Current CSS size. */
  get size(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  private init(): void {
    const { gl } = this;
    const shader = (type: number, source: string) => {
      const s = gl.createShader(type) as WebGLShader;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(`WebGL shader: ${gl.getShaderInfoLog(s) ?? ''}`);
      return s;
    };
    const program = gl.createProgram() as WebGLProgram;
    const vs = shader(gl.VERTEX_SHADER, VERTEX);
    const fs = shader(gl.FRAGMENT_SHADER, FRAGMENT);
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(`WebGL program: ${gl.getProgramInfoLog(program) ?? ''}`);
    const buffer = () => gl.createBuffer() as WebGLBuffer;
    const capsule = buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, capsule);
    gl.bufferData(gl.ARRAY_BUFFER, CAPSULE, gl.STATIC_DRAW);
    const texture = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const u = Object.fromEntries(
      UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as Resources['u'];
    this.res = {
      program,
      vao: gl.createVertexArray() as WebGLVertexArrayObject,
      capsule,
      path: buffer(),
      segments: buffer(),
      symbols: buffer(),
      templates: buffer(),
      texture,
      capacity: new Map(),
      u,
    };
  }

  /** Sizes the drawing buffer for HiDPI screens, capped by `maxPixelRatio` and `maxPixels`. */
  resize(width: number, height: number, devicePixelRatio = 1): void {
    let ratio = Math.max(1, Math.min(this.maxPixelRatio, devicePixelRatio || 1));
    const area = width * height * ratio * ratio;
    if (area > this.maxPixels)
      ratio = Math.max(0.5, Math.sqrt(this.maxPixels / Math.max(1, width * height)));
    const w = Math.max(1, Math.round(width * ratio));
    const h = Math.max(1, Math.round(height * ratio));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    if ('style' in this.canvas) {
      this.canvas.style.width = `${width}px`;
      this.canvas.style.height = `${height}px`;
    }
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    this.fallback?.resize(width, height, ratio);
  }

  clear(): void {
    const { gl } = this;
    if (this.lost) return;
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  }

  render(marks: readonly Mark[], options: RenderOptions = {}): void {
    this.last = { marks, options };
    const res = this.res;
    if (this.lost || !res) return;
    const { gl } = this;
    const resolve = options.resolveColor ?? noResolve;
    const stats = this.stats;
    stats.drawCalls = 0;
    stats.gpuMarks = 0;
    stats.canvasMarks = 0;
    stats.canvasLayers = 0;
    stats.bufferAllocations = 0;

    const commands = this.build(marks, resolve);
    this.clear();
    if (!commands.length) return;

    this.upload(res.path, this.pathArena);
    this.upload(res.segments, this.segArena);
    this.upload(res.symbols, this.symArena);
    this.upload(res.templates, this.tplArena);

    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.useProgram(res.program);
    gl.bindVertexArray(res.vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.STENCIL_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    gl.uniform2f(res.u.u_size as WebGLUniformLocation, this.width || 1, this.height || 1);
    gl.uniform1i(res.u.u_tex as WebGLUniformLocation, 0);
    gl.uniform1f(res.u.u_layers as WebGLUniformLocation, 0);
    const clip = options.clip;
    if (clip) {
      const r = this.ratio;
      const x0 = Math.floor(clip.x * r);
      const y0 = Math.floor(clip.y * r);
      const x1 = Math.ceil((clip.x + clip.width) * r);
      const y1 = Math.ceil((clip.y + clip.height) * r);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x0, gl.drawingBufferHeight - y1, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
    }

    for (const cmd of commands) {
      switch (cmd.op) {
        case 'fill':
          this.pathAttributes(res);
          gl.uniform1i(res.u.u_kind as WebGLUniformLocation, KIND_PATH);
          this.stencilNonzero();
          this.draw(() => gl.drawArrays(gl.TRIANGLES, cmd.first, cmd.count));
          this.cover(res, cmd.cover, cmd.paint);
          break;
        case 'stroke':
          this.instanceAttributes(res.capsule, 3, 0, res.segments, 4, cmd.first);
          gl.uniform1i(res.u.u_kind as WebGLUniformLocation, KIND_SEGMENT);
          gl.uniform1f(res.u.u_half as WebGLUniformLocation, cmd.half);
          gl.colorMask(false, false, false, false);
          gl.stencilFunc(gl.ALWAYS, 1, 0xff);
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
          this.draw(() => gl.drawArraysInstanced(gl.TRIANGLES, 0, CAPSULE_VERTICES, cmd.count));
          this.cover(res, cmd.cover, cmd.paint);
          break;
        case 'symbols':
          if (cmd.ring) {
            this.layered(res, cmd, cmd.ring);
            break;
          }
          this.instanceAttributes(res.templates, 2, cmd.template, res.symbols, 4, cmd.first);
          gl.uniform1i(res.u.u_kind as WebGLUniformLocation, KIND_SYMBOL);
          this.stencilNonzero();
          this.draw(() => gl.drawArraysInstanced(gl.TRIANGLES, 0, cmd.vertices, cmd.count));
          this.cover(res, cmd.cover, cmd.paint);
          break;
        case 'canvas':
          this.composite(res, cmd.marks, options, resolve);
          break;
      }
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.bindVertexArray(null);
  }

  /** Turns marks into draw commands and fills the vertex arenas. */
  private build(marks: readonly Mark[], resolve: ColorResolver): Command[] {
    const commands: Command[] = [];
    const sink = this.sink;
    const tol = 0.25 / this.ratio;
    this.pathArena.reset();
    this.segArena.reset();
    this.symArena.reset();
    this.tplArena.reset();
    // Vertices 0–5: the whole surface (cover of the canvas layer).
    this.quad(0, 0, this.width, this.height);
    const stats = this.stats;
    let i = 0;
    while (i < marks.length) {
      const first = marks[i] as Mark;
      const fill = this.fillPaint(first, resolve);
      if (fill === undefined) {
        const prev = commands[commands.length - 1];
        if (prev?.op === 'canvas') prev.marks.push(first);
        else commands.push({ op: 'canvas', marks: [first] });
        stats.canvasMarks++;
        i++;
        continue;
      }
      const stroked = isStrokeMark(first);
      const dash = parseDash(first.dash);
      if (first.type === 'symbol') {
        const ring = first.stroke ? this.ringPaint(first, resolve) : null;
        // Opaque rings draw as dilated symbols, layered like the canvas chunks.
        const layered = this.depth && ring && !dash && opaque(ring) && opaque(fill);
        if (ring && !layered) this.ring(commands, first, resolve, tol, dash, [first]);
        this.symbols(commands, first, fill, tol, layered ? ring : null);
        stats.gpuMarks++;
        i++;
        continue;
      }
      // Same-style rects, arcs and rules merge into one path, as on canvas.
      const mergeable = first.type === 'rect' || first.type === 'arc' || first.type === 'rule';
      const key = styleKey(first);
      const group = [first];
      let j = i + 1;
      while (mergeable && j < marks.length) {
        const m = marks[j] as Mark;
        if (m.type !== first.type || isStrokeMark(m) !== stroked || styleKey(m) !== key) break;
        group.push(m);
        j++;
      }
      stats.gpuMarks += group.length;
      i = j;
      if (stroked) {
        const color =
          first.stroke ?? (typeof first.fill === 'string' ? first.fill : undefined) ?? '#000';
        this.stroke(commands, group, tol, dash, (first.strokeWidth ?? 2) / 2, {
          alpha: (first.opacity ?? 1) * (first.strokeOpacity ?? 1),
          color: toRGBA(resolve(color)),
          gradient: null,
        });
        continue;
      }
      if (first.stroke) this.ring(commands, first, resolve, tol, dash, group);
      sink.reset(tol);
      for (const m of group) drawMark(sink, m);
      const bounds = new Bounds();
      const start = this.pathArena.length / 2;
      const count = writeFans(sink, this.pathArena, bounds);
      if (!count || bounds.empty) continue;
      commands.push({
        op: 'fill',
        first: start,
        count,
        cover: this.cover4(bounds),
        paint: fill,
      });
    }
    return commands;
  }

  /**
   * Fill paint of a mark (alpha includes `opacity` × `fillOpacity`), or `undefined` when
   * the GPU path cannot draw the mark (the canvas layer draws it).
   */
  private fillPaint(mark: Mark, resolve: ColorResolver): Paint | undefined {
    switch (mark.type) {
      case 'rect':
      case 'arc':
      case 'line':
      case 'area':
      case 'symbol':
      case 'polygon':
      case 'rule':
        break;
      default:
        return undefined;
    }
    const alpha = (mark.opacity ?? 1) * (mark.fillOpacity ?? 1);
    const fill = mark.fill;
    if (fill === undefined) return { alpha, color: [0, 0, 0, 1], gradient: null };
    if (typeof fill === 'string') return { alpha, color: toRGBA(resolve(fill)), gradient: null };
    return this.gradient(fill, alpha, resolve);
  }

  private gradient(
    paint: LinearGradientPaint,
    alpha: number,
    resolve: ColorResolver,
  ): Paint | undefined {
    if (paint.type !== 'linear-gradient' || !paint.stops.length) return undefined;
    if (paint.stops.length > MAX_STOPS) return undefined;
    const dx = paint.x2 - paint.x1;
    const dy = paint.y2 - paint.y1;
    const dd = dx * dx + dy * dy;
    // Canvas paints nothing with a zero-length gradient.
    if (!(dd > 0)) return { alpha: 0, color: [0, 0, 0, 0], gradient: null };
    const stops = paint.stops
      .map((s, k) => ({ s, k }))
      .sort((a, b) => a.s.offset - b.s.offset || a.k - b.k)
      .map(({ s }) => s);
    return {
      alpha,
      color: [0, 0, 0, 0],
      gradient: {
        g0: [paint.x1, paint.y1],
        gd: [dx / dd, dy / dd],
        offsets: stops.map((s) => Math.min(1, Math.max(0, s.offset))),
        colors: stops.map((s) => {
          const c = toRGBA(resolve(s.color));
          return [c[0], c[1], c[2], c[3] * s.opacity] as const;
        }),
      },
    };
  }

  /** Paint of a ring: the stroke colour at the mark's opacity (canvas skips strokeOpacity). */
  private ringPaint(style: MarkStyle, resolve: ColorResolver): Paint {
    return {
      alpha: style.opacity ?? 1,
      color: toRGBA(resolve(style.stroke as string)),
      gradient: null,
    };
  }

  /** Stroke of the outline drawn before the fill (`paint-order: stroke`), width 1 by default. */
  private ring(
    commands: Command[],
    style: MarkStyle,
    resolve: ColorResolver,
    tol: number,
    dash: number[] | null,
    group: readonly Mark[],
  ): void {
    this.stroke(
      commands,
      group,
      tol,
      dash,
      (style.strokeWidth ?? 1) / 2,
      this.ringPaint(style, resolve),
    );
  }

  private stroke(
    commands: Command[],
    group: readonly Mark[],
    tol: number,
    dash: number[] | null,
    half: number,
    paint: Paint,
  ): void {
    if (!(half > 0)) return;
    const sink = this.sink;
    sink.reset(tol);
    for (const m of group) drawMark(sink, m);
    const bounds = new Bounds();
    const first = this.segArena.length / 4;
    const count = writeSegments(sink, this.segArena, bounds, half, dash);
    if (!count || bounds.empty) return;
    commands.push({ op: 'stroke', first, count, half, cover: this.cover4(bounds), paint });
  }

  /**
   * A symbol batch: one template triangle fan, one instance (x, y, size, layer) per point.
   * With an opaque `ring`, every point also gets a ring instance (the symbol dilated by
   * the ring width) and the instances are depth-layered per chunk of 64 points, so later
   * points cut a gap into earlier ones exactly like the canvas renderer's chunks.
   */
  private symbols(
    commands: Command[],
    mark: SymbolMark,
    paint: Paint,
    tol: number,
    ring: Paint | null,
  ): void {
    const { xs, ys, size } = mark;
    const n = Math.min(xs.length, ys.length);
    const out = this.symArena;
    const grow = ring ? (mark.strokeWidth ?? 1) : 0;
    let maxSize = 0;
    const bounds = new Bounds();
    const write = (extra: number, layer: number) => {
      out.reserve(n * 4);
      const d = out.data;
      let o = out.length;
      for (let k = 0; k < n; k++) {
        const x = xs[k] as number;
        const y = ys[k] as number;
        const s = typeof size === 'number' ? size : (size[k] as number);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !(s > 0)) continue;
        d[o++] = x;
        d[o++] = y;
        d[o++] = s + extra;
        d[o++] = ring ? 2 * Math.floor(k / CHUNK) + layer : 0;
        if (s + extra > maxSize) maxSize = s + extra;
        bounds.add(x, y, s + extra);
      }
      const start = out.length / 4;
      out.length = o;
      return [start, o / 4 - start] as const;
    };
    const ringRange = ring ? write(grow, 0) : null;
    const [first, placed] = write(0, 1);
    if (!placed) return;
    const template = symbolTemplate(mark.shape, maxSize, tol);
    const tpl = this.tplArena;
    const tplFirst = tpl.length / 2;
    tpl.reserve(template.length);
    tpl.data.set(template, tpl.length);
    tpl.length += template.length;
    commands.push({
      op: 'symbols',
      template: tplFirst,
      vertices: template.length / 2,
      first,
      count: placed,
      cover: this.cover4(bounds),
      paint,
      layers: ring ? 2 * Math.ceil(n / CHUNK) : 0,
      ring: ring && ringRange ? { first: ringRange[0], paint: ring } : null,
    });
  }

  private quad(x0: number, y0: number, x1: number, y1: number): number {
    const a = this.pathArena;
    const first = a.length / 2;
    a.reserve(12);
    a.data.set([x0, y0, x1, y0, x1, y1, x0, y0, x1, y1, x0, y1], a.length);
    a.length += 12;
    return first;
  }

  private cover4(b: Bounds): number {
    return this.quad(Math.floor(b.x0) - 1, Math.floor(b.y0) - 1, b.x1 + 1, b.y1 + 1);
  }

  /** Uploads an arena into a reused buffer, growing it only when needed. */
  private upload(buffer: WebGLBuffer, arena: Arena): void {
    const { gl } = this;
    const res = this.res as Resources;
    if (!arena.length) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const bytes = arena.length * 4;
    if ((res.capacity.get(buffer) ?? 0) < bytes) {
      gl.bufferData(gl.ARRAY_BUFFER, arena.data.byteLength, gl.DYNAMIC_DRAW);
      res.capacity.set(buffer, arena.data.byteLength);
      this.stats.bufferAllocations++;
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, arena.data, 0, arena.length);
  }

  private pathAttributes(res: Resources): void {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, res.path);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.vertexAttribDivisor(0, 0);
    gl.disableVertexAttribArray(1);
  }

  private instanceAttributes(
    template: WebGLBuffer,
    templateSize: number,
    templateFirst: number,
    instances: WebGLBuffer,
    instanceSize: number,
    instanceFirst: number,
  ): void {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, template);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(
      0,
      templateSize,
      gl.FLOAT,
      false,
      templateSize * 4,
      templateFirst * templateSize * 4,
    );
    gl.vertexAttribDivisor(0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(
      1,
      instanceSize,
      gl.FLOAT,
      false,
      instanceSize * 4,
      instanceFirst * instanceSize * 4,
    );
    gl.vertexAttribDivisor(1, 1);
  }

  /**
   * Opaque symbols with rings: rings and fills are drawn straight (no stencil) with a
   * depth test, each instance at its layer, so the result is the canvas paint order
   * (rings then fills per chunk of 64 points) in two draw calls.
   */
  private layered(
    res: Resources,
    cmd: Extract<Command, { op: 'symbols' }>,
    ring: { first: number; paint: Paint },
  ): void {
    const { gl } = this;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.clearDepth(1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.colorMask(true, true, true, true);
    gl.stencilFunc(gl.ALWAYS, 0, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    gl.uniform1i(res.u.u_kind as WebGLUniformLocation, KIND_SYMBOL);
    gl.uniform1f(res.u.u_layers as WebGLUniformLocation, cmd.layers);
    for (const [first, paint] of [
      [ring.first, ring.paint],
      [cmd.first, cmd.paint],
    ] as const) {
      this.instanceAttributes(res.templates, 2, cmd.template, res.symbols, 4, first);
      this.setPaint(res, paint);
      this.draw(() => gl.drawArraysInstanced(gl.TRIANGLES, 0, cmd.vertices, cmd.count));
    }
    gl.uniform1f(res.u.u_layers as WebGLUniformLocation, 0);
    gl.disable(gl.DEPTH_TEST);
  }

  /** Stencil pass with nonzero winding: front faces count up, back faces down. */
  private stencilNonzero(): void {
    const { gl } = this;
    gl.colorMask(false, false, false, false);
    gl.stencilFunc(gl.ALWAYS, 0, 0xff);
    gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP);
    gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP);
  }

  /** Colours the pixels the stencil pass marked (and resets them to 0). */
  private cover(res: Resources, first: number, paint: Paint): void {
    const { gl } = this;
    this.pathAttributes(res);
    gl.uniform1i(res.u.u_kind as WebGLUniformLocation, KIND_PATH);
    gl.colorMask(true, true, true, true);
    gl.stencilFunc(gl.NOTEQUAL, 0, 0xff);
    gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO);
    this.setPaint(res, paint);
    this.draw(() => gl.drawArrays(gl.TRIANGLES, first, 6));
  }

  private setPaint(res: Resources, paint: Paint): void {
    const { gl } = this;
    const u = res.u;
    gl.uniform1f(u.u_alpha as WebGLUniformLocation, paint.alpha);
    const g = paint.gradient;
    if (!g) {
      gl.uniform1i(u.u_paint as WebGLUniformLocation, PAINT_SOLID);
      gl.uniform4f(u.u_color as WebGLUniformLocation, ...paint.color);
      return;
    }
    gl.uniform1i(u.u_paint as WebGLUniformLocation, PAINT_GRADIENT);
    gl.uniform2f(u.u_g0 as WebGLUniformLocation, g.g0[0], g.g0[1]);
    gl.uniform2f(u.u_gd as WebGLUniformLocation, g.gd[0], g.gd[1]);
    gl.uniform1i(u.u_stops as WebGLUniformLocation, g.offsets.length);
    const offsets = new Float32Array(MAX_STOPS);
    offsets.set(g.offsets);
    const colors = new Float32Array(MAX_STOPS * 4);
    g.colors.forEach((c, k) => colors.set(c, k * 4));
    gl.uniform1fv(u.u_offsets as WebGLUniformLocation, offsets);
    gl.uniform4fv(u.u_colors as WebGLUniformLocation, colors);
  }

  /** Draws marks with Canvas 2D, uploads the layer as a texture and blends it in place. */
  private composite(
    res: Resources,
    marks: Mark[],
    options: RenderOptions,
    resolve: ColorResolver,
  ): void {
    const { gl } = this;
    const layer = this.fallbackLayer();
    if (!layer) return;
    layer.render(marks, { ...options, resolveColor: resolve });
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, res.texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer.canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.pathAttributes(res);
    gl.uniform1i(res.u.u_kind as WebGLUniformLocation, KIND_PATH);
    gl.uniform1i(res.u.u_paint as WebGLUniformLocation, PAINT_TEXTURE);
    gl.uniform1f(res.u.u_alpha as WebGLUniformLocation, 1);
    gl.colorMask(true, true, true, true);
    gl.stencilFunc(gl.ALWAYS, 0, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    this.draw(() => gl.drawArrays(gl.TRIANGLES, 0, 6));
    this.stats.canvasLayers++;
  }

  private fallbackLayer(): CanvasRenderer | null {
    if (this.fallback) return this.fallback;
    let canvas: HTMLCanvasElement | OffscreenCanvas | null = null;
    if (typeof OffscreenCanvas !== 'undefined') canvas = new OffscreenCanvas(1, 1);
    else if (typeof document !== 'undefined') canvas = document.createElement('canvas');
    if (!canvas) return null;
    try {
      // Same backing size as the GPU canvas: the ratio is passed through uncapped.
      this.fallback = new CanvasRenderer(canvas, { maxPixelRatio: Infinity, maxPixels: Infinity });
    } catch {
      return null;
    }
    this.fallback.resize(this.width, this.height, this.ratio);
    return this.fallback;
  }

  private draw(call: () => void): void {
    call();
    this.stats.drawCalls++;
  }

  /** Frees the GPU buffers, texture and program and removes the context listeners. */
  destroy(): void {
    const { gl } = this;
    this.canvas.removeEventListener('webglcontextlost', this.onLost as EventListener);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored as EventListener);
    const res = this.res;
    this.res = null;
    this.last = null;
    this.fallback?.destroy();
    this.fallback = null;
    if (!res || this.lost) return;
    for (const b of [res.capsule, res.path, res.segments, res.symbols, res.templates])
      gl.deleteBuffer(b);
    gl.deleteTexture(res.texture);
    gl.deleteVertexArray(res.vao);
    gl.deleteProgram(res.program);
  }
}

/** What the current browser offers for WebGL2 (probed once, then cached). */
export interface WebGLSupport {
  /** A WebGL2 context can be created. */
  webgl2: boolean;
  /** WebGL2 runs on a software rasteriser (SwiftShader, llvmpipe…) or with a major performance caveat. */
  software: boolean;
  /** The unmasked GPU name when the browser reveals it. */
  gpu: string;
}

let support: WebGLSupport | null = null;

/** Probes WebGL2 once (a throwaway context, released at once). False on the server. */
export function getWebGLSupport(): WebGLSupport {
  if (support) return support;
  const result: WebGLSupport = { webgl2: false, software: false, gpu: '' };
  if (typeof document !== 'undefined') {
    try {
      const fast = probe({ failIfMajorPerformanceCaveat: true });
      const any = fast ?? probe({});
      if (any) {
        result.webgl2 = true;
        result.gpu = any.gpu;
        result.software =
          !fast || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(any.gpu);
      }
    } catch {
      // WebGL disabled by policy or flags
    }
  }
  support = result;
  return result;
}

function probe(attributes: WebGLContextAttributes): { gpu: string } | null {
  const gl = document.createElement('canvas').getContext('webgl2', attributes);
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return { gpu };
}

/**
 * The WebGL2 renderer as a `RendererModule` (what `renderer="webgl"` loads). Pass it
 * directly to skip the lazy loading: `renderer={webglRenderer}`.
 */
export const webglRenderer: RendererModule = {
  name: 'webgl',
  isSupported: () => getWebGLSupport().webgl2,
  create: (canvas, options) => new WebGLRenderer(canvas, options),
};
