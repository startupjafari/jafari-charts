/**
 * A recording stand-in for WebGL2RenderingContext: constants are distinct numbers, object
 * factories return tagged objects, every other method records its call.
 */
export interface MockCanvas {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  calls: Array<[string, ...unknown[]]>;
  /** Names of the recorded calls, in order. */
  names(): string[];
  /** Dispatches a context event ('webglcontextlost' / 'webglcontextrestored'). */
  fire(type: string): { prevented: boolean };
  listeners: Map<string, Set<EventListener>>;
  state: { lost: boolean };
}

export function mockCanvas(options: { stencil?: boolean } = {}): MockCanvas {
  const calls: Array<[string, ...unknown[]]> = [];
  const listeners = new Map<string, Set<EventListener>>();
  const state = { lost: false };
  let next = 1;
  const canvas = {
    width: 300,
    height: 150,
    style: {} as Record<string, string>,
    getContext: (type: string) => (type === 'webgl2' ? gl : null),
    addEventListener: (type: string, fn: EventListener) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)?.add(fn);
    },
    removeEventListener: (type: string, fn: EventListener) => listeners.get(type)?.delete(fn),
  };
  const fixed: Record<string, unknown> = {
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getContextAttributes: () => ({ stencil: options.stencil ?? true }),
    isContextLost: () => state.lost,
    getExtension: () => null,
    getUniformLocation: (_p: unknown, name: string) => ({ uniform: name }),
  };
  const gl = new Proxy({} as Record<string, unknown>, {
    get(_t, prop: string) {
      if (prop === 'drawingBufferWidth') return canvas.width;
      if (prop === 'drawingBufferHeight') return canvas.height;
      if (prop === 'canvas') return canvas;
      if (/^[A-Z0-9_]+$/.test(prop)) return `GL_${prop}`;
      if (prop in fixed) return fixed[prop];
      if (prop.startsWith('create')) return () => ({ id: next++, kind: prop.slice(6) });
      return (...args: unknown[]) => {
        calls.push([prop, ...args]);
      };
    },
  }) as unknown as WebGL2RenderingContext;
  return {
    canvas: canvas as unknown as HTMLCanvasElement,
    gl,
    calls,
    names: () => calls.map((c) => c[0]),
    fire(type) {
      const event = { type, prevented: false, preventDefault: () => (event.prevented = true) };
      for (const fn of listeners.get(type) ?? []) fn(event as unknown as Event);
      return event;
    },
    listeners,
    state,
  };
}

/** A minimal 2D context for the canvas fallback layer (records calls by name). */
export function fake2d() {
  const calls: string[] = [];
  const ctx = new Proxy({ globalAlpha: 1, lineWidth: 1 } as Record<string, unknown>, {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      if (prop === 'createLinearGradient') return () => ({ addColorStop: () => {} });
      return () => calls.push(prop);
    },
    set(target, prop: string, value) {
      target[prop] = value;
      return true;
    },
  });
  return { ctx, calls };
}
