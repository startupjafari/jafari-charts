import {
  getMessages,
  type ChartMessages,
  type KeysMatching,
  type Locale,
} from '@startupjafari/charts-core';
import { normalizeTheme, themeInlineVars, type ThemeInput } from '@startupjafari/charts-themes';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { ChartStyles } from '../../components/ChartStyles';
import { useControllableState } from '../../hooks/useControllableState';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { DrillSceneContext, type DrillScene, type DrillSceneHost } from '../../internal/drillScene';
import { useIsomorphicLayoutEffect } from '../../internal/env';
import { useChartConfig, type AnimationOptions } from '../../providers/ChartProvider';
import {
  area,
  between,
  center,
  contains,
  interiorPoint,
  shapeAt,
  dot,
  mix,
  pathOf,
  plan as planMorph,
  sceneShapes,
  settle,
  smooth,
  type MorphPair,
  type MorphShape,
} from './morph';

/** Drill-down strings; defaults come from the chart messages (en/ru/kk). */
export type DrillDownTexts = Pick<ChartMessages, 'all' | 'back' | 'drilldown' | 'drillLevel'>;

/** Props to spread into the chart of a level (`<PieChart {...level.drill} />`). */
export interface DrillDownChartProps<T> {
  /** Clicking (or pressing Enter on) an item with children drills into it. */
  onClick: (event: { datum: T | null | undefined }) => void;
  /** True while the level's children load (`loadChildren`). */
  loading: boolean;
  /** True when loading the level's children failed. */
  error: boolean;
  /** Loads the level again after an error. */
  onRetry: (() => void) | undefined;
}

/** What `render` receives: one level of the hierarchy. */
export interface DrillDownLevel<T> {
  /** Items of the level: the top-level data, or the children of `parent`. */
  items: readonly T[];
  /** 0 at the top. */
  depth: number;
  /** Items drilled into, from the top down (empty at the top). */
  path: readonly T[];
  /** The item whose children the level shows (`null` at the top). */
  parent: T | null;
  /** Spread into the level's chart: click handling plus the loading and error states. */
  drill: DrillDownChartProps<T>;
  /** Whether an item has children to drill into. */
  canDrill: (item: T) => boolean;
  /** Drills into an item (no-op for leaves). */
  drillInto: (item: T) => void;
  /** Goes up `levels` levels (default 1). */
  up: (levels?: number) => void;
  /** Goes to a depth on the current path (0 = top). */
  goTo: (depth: number) => void;
}

/** Props of `DrillDown`. */
export interface DrillDownProps<T extends object> {
  /** Top-level items. Nested items sit in `childrenKey` or come from `loadChildren`. */
  data: readonly T[];
  /** Draws a level, usually as a chart: `({ items, depth, drill }) => <PieChart data={items} {...drill} />`. */
  render: (level: DrillDownLevel<T>) => ReactNode;
  /** Field naming an item in the breadcrumbs. Default `"name"`. */
  labelKey?: KeysMatching<T, string | number>;
  /** Field holding an item's children. Default `"children"`. */
  childrenKey?: KeysMatching<T, readonly unknown[]>;
  /** Field identifying an item among its siblings in `path`. Default: `labelKey`. */
  idKey?: KeysMatching<T, string | number>;
  /**
   * Loads the children of an item without a `childrenKey` array (once per item; failures
   * show the error state with a retry button).
   */
  loadChildren?: (item: T, path: readonly T[]) => Promise<readonly T[]> | readonly T[];
  /** With `loadChildren`: items that have no children to load. */
  isLeaf?: (item: T) => boolean;
  /** Controlled path: ids (`idKey`) from the top down. Unknown ids are ignored. */
  path?: readonly string[];
  /** Initial path when uncontrolled. */
  defaultPath?: readonly string[];
  /** Called with the new path (ids from the top down) when the user drills in or out. */
  onPathChange?: (path: string[]) => void;
  /** Called when an item without children is clicked. */
  onLeafClick?: (item: T, path: readonly T[]) => void;
  /** Label of the top level in the breadcrumbs. Default: the localised "All". */
  rootLabel?: string;
  /** Show the back button and breadcrumbs above the level. Default true. */
  breadcrumbs?: boolean;
  /** Overrides for the drill-down strings (back button, breadcrumbs, announcements). */
  texts?: Partial<DrillDownTexts>;
  /** Locale of the built-in strings (default: `ChartProvider`, then `'en'`). */
  locale?: Locale;
  /** Overrides of built-in strings (as on charts). */
  messages?: Partial<ChartMessages>;
  /** Theme of the breadcrumbs and transitions (as on charts). */
  theme?: ThemeInput;
  /**
   * How levels change. `"morph"` (default): the clicked shape is cut into pieces that flow
   * into the marks of the next level — a slice becomes the bars of its breakdown — and
   * gather back on the way up; it works with any chart of the library. `"zoom"`: the next
   * level grows out of the clicked point. Levels drawn without a chart (or still loading)
   * always zoom.
   */
  transition?: 'morph' | 'zoom';
  /**
   * `false` disables the transition between levels; `duration` tunes it (default 760 ms for
   * the morph, 320 ms for the zoom).
   */
  animation?: boolean | AnimationOptions;
  /** Class name added to the root element. */
  className?: string;
  /** Inline style of the root element. */
  style?: CSSProperties;
}

type Loaded<T> = { status: 'ready'; items: readonly T[] } | { status: 'error'; error: unknown };

interface Origin {
  x: number;
  y: number;
}

const DEFAULT_DURATION = 320;
const MORPH_DURATION = 760;
/** Share of the morph over which the pieces set off one after another. */
const STAGGER = 0.32;
/** Most marks a level may have to morph (larger scenes zoom). */
const MAX_PIECES = 400;
const MAX_SHAPES = 2000;
/** How long a level may take to draw its chart before the morph gives way to the zoom. */
const WAIT_MS = 450;
const SVG_NS = 'http://www.w3.org/2000/svg';

interface MorphStart<T> {
  dir: 'down' | 'up';
  /** Shapes of the level being left, in stage pixels. */
  shapes: MorphShape[];
  /** Down: the clicked shape (null: none found; the pieces grow out of the origin). */
  source: MorphShape | null;
  /** Up: a point inside the shape of the new level the morph gathers into. */
  point: Origin | null;
  /** Up: the item it gathers into (found by datum index when the point misses). */
  target: T | null;
}

const largest = (list: readonly MorphShape[]) =>
  list.reduce<MorphShape | null>((a, s) => (!a || area(s.pts) > area(a.pts) ? s : a), null);

let colorMix: boolean | undefined;
const supportsColorMix = () =>
  (colorMix ??=
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('color', 'color-mix(in oklab, red 50%, blue)'));
const EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const SEP = '\u0000';

/**
 * Drill-down between charts: clicking an item of a level shows its children as the next
 * level, drawn by `render` — a pie of faculties, then a bar chart of a faculty's groups,
 * and so on to any depth. Breadcrumbs and a back button (also Backspace) go back up; the
 * path can be controlled (`path`, e.g. kept in the URL). Children are nested in the data
 * or loaded on demand (`loadChildren`). By default the clicked shape morphs into the marks
 * of the next level and gathers back on the way up (`transition`, any chart of the library);
 * with `transition="zoom"` the new level grows out of the clicked point instead.
 */
export function DrillDown<T extends object>(props: DrillDownProps<T>) {
  const config = useChartConfig();
  const labelKey = props.labelKey ?? ('name' as KeysMatching<T, string | number>);
  const childrenKey = props.childrenKey ?? ('children' as KeysMatching<T, readonly unknown[]>);
  const idKey = props.idKey ?? labelKey;
  const locale = props.locale ?? config.locale ?? 'en';
  const messages =
    config.messages || props.messages
      ? getMessages(locale, { ...config.messages, ...props.messages })
      : getMessages(locale);
  const texts: DrillDownTexts = {
    all: messages.all,
    back: messages.back,
    drilldown: messages.drilldown,
    drillLevel: messages.drillLevel,
    ...props.texts,
  };
  const themeInput = props.theme ?? config.theme ?? 'auto';
  const reducedMotion = useReducedMotion();
  const anim = props.animation ?? config.animation ?? true;
  const custom = typeof anim === 'object' ? anim.duration : undefined;
  // `duration: 0` turns the transition off, as it does for the charts.
  const animate = anim !== false && !reducedMotion && (custom === undefined || custom > 0);
  const morphing = animate && (props.transition ?? 'morph') === 'morph';
  const duration = custom ?? DEFAULT_DURATION;
  const morphDuration = custom ?? MORPH_DURATION;

  const [ids, setIds] = useControllableState<readonly string[]>(
    props.path,
    props.defaultPath ?? [],
    props.onPathChange as ((path: readonly string[]) => void) | undefined,
  );
  const [loaded, setLoaded] = useState<ReadonlyMap<string, Loaded<T>>>(() => new Map());
  const inflight = useRef(new Set<string>());

  const label = (item: T) => String(item[labelKey] ?? '');
  const idOf = (item: T) => String(item[idKey] ?? '');
  const staticChildren = (item: T): readonly T[] | null => {
    const kids = item[childrenKey];
    return Array.isArray(kids) ? (kids as readonly T[]) : null;
  };
  const canDrill = (item: T) => {
    const kids = staticChildren(item);
    if (kids) return kids.length > 0;
    return props.loadChildren !== undefined && !props.isLeaf?.(item);
  };

  // Resolve the path: walk the ids down the hierarchy while they match items with children.
  const trail: T[] = [];
  let items: readonly T[] = props.data;
  let state: 'ready' | 'loading' | 'error' = 'ready';
  let pendingKey: string | null = null;
  for (const id of ids) {
    const item = items.find((x) => idOf(x) === id);
    if (!item || !canDrill(item)) break;
    trail.push(item);
    const kids = staticChildren(item);
    if (kids) {
      items = kids;
      continue;
    }
    const key = trail.map(idOf).join(SEP);
    const entry = loaded.get(key);
    if (entry?.status === 'ready') {
      items = entry.items;
      continue;
    }
    items = [];
    state = entry?.status === 'error' ? 'error' : 'loading';
    if (!entry) pendingKey = key;
    break;
  }
  const depth = trail.length;
  const parent = trail.at(-1) ?? null;
  const levelKey = trail.map(idOf).join(SEP);

  // Load the children the path needs (once per item; retry clears the entry).
  const loadChildren = props.loadChildren;
  const loadTarget = pendingKey !== null ? parent : null;
  const loadPath = useRef<readonly T[]>(trail);
  loadPath.current = trail;
  useEffect(() => {
    if (pendingKey === null || !loadTarget || !loadChildren) return;
    if (inflight.current.has(pendingKey)) return;
    inflight.current.add(pendingKey);
    const key = pendingKey;
    const settle = (entry: Loaded<T>) => {
      inflight.current.delete(key);
      setLoaded((m) => new Map(m).set(key, entry));
    };
    Promise.resolve()
      .then(() => loadChildren(loadTarget, loadPath.current.slice(0, -1)))
      .then(
        (kids) => settle({ status: 'ready', items: kids }),
        (error: unknown) => settle({ status: 'error', error }),
      );
  }, [pendingKey, loadTarget, loadChildren]);

  // ---- Navigation ------------------------------------------------------------------------
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const levelRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  /** Where the pointer last went down on the stage (null after keyboard input). */
  const pointer = useRef<Origin | null>(null);
  /** Origin of the transition into each depth, so going up shrinks back into it. */
  const origins = useRef<Origin[]>([]);
  /** A point inside the shape drilled into at each depth (to gather back into it). */
  const inside = useRef<(Origin | null)[]>([]);
  /** The transition planned by the last navigation, played once the new level is drawn. */
  const planned = useRef<{
    from: string;
    dir: 'down' | 'up';
    origin: Origin | null;
    focus: boolean;
    morph: MorphStart<T> | null;
  } | null>(null);
  const running = useRef<Animation[]>([]);
  const overlayRef = useRef<SVGSVGElement>(null);
  /** Scenes the charts of the level publish (normally one). */
  const scenes = useRef(new Map<object, DrillScene>());
  /** A morph waiting for the new level's chart to draw. */
  const waiting = useRef<{ morph: MorphStart<T>; origin: Origin; timer: number } | null>(null);
  const frame = useRef(0);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const tryStartRef = useRef<() => boolean>(() => false);
  const [host] = useState<DrillSceneHost>(() => ({
    publish(owner, scene) {
      if (scene) scenes.current.set(owner, scene);
      else scenes.current.delete(owner);
      if (scene && waiting.current) tryStartRef.current();
    },
    entering: () => !!planned.current?.morph || !!waiting.current,
  }));
  // Re-renders after every navigation, also when a controlled `path` does not follow it.
  const [moves, bump] = useState(0);
  /** Keyboard focus waits for the level to draw something focusable (children loading). */
  const focusLater = useRef(false);

  const centerOf = (): Origin | null => {
    const el = stageRef.current;
    return el ? { x: el.clientWidth / 2, y: el.clientHeight / 2 } : null;
  };

  /** The scene drawn in the current level, if its chart published one. */
  const currentScene = (): DrillScene | null => {
    const level = levelRef.current;
    if (!level) return null;
    for (const scene of scenes.current.values()) {
      if (level.contains(scene.element) && scene.element.isConnected) return scene;
    }
    return null;
  };

  /** Where a scene's origin sits on the stage. */
  const offsetOf = (el: HTMLElement) => {
    const stage = stageRef.current;
    if (!stage) return { x: 0, y: 0 };
    const a = el.getBoundingClientRect();
    const b = stage.getBoundingClientRect();
    return { x: a.left - b.left, y: a.top - b.top };
  };

  const navigate = (next: readonly string[], nextDepth: number, datum?: T) => {
    const dir = nextDepth > depth ? 'down' : 'up';
    if (dir === 'down') origins.current[depth] = pointer.current ?? centerOf() ?? { x: 0, y: 0 };
    const origin =
      dir === 'down'
        ? (origins.current[depth] ?? null)
        : (origins.current[nextDepth] ?? centerOf());
    const root = rootRef.current;
    const focus = !!root && root.contains(root.ownerDocument.activeElement);
    // Capture the shapes as drawn now: the level is replaced by a copy right after.
    let morph: MorphStart<T> | null = null;
    const scene = morphing ? currentScene() : null;
    if (scene && typeof requestAnimationFrame === 'function') {
      const o = offsetOf(scene.element);
      const shapes = sceneShapes(scene.marks, o.x, o.y);
      if (shapes.length && shapes.length <= MAX_SHAPES) {
        let source: MorphShape | null = null;
        if (dir === 'down') {
          // The clicked shape: under the pointer, else the chart's active (focused) item.
          // Mark indices mean different things in different charts, so they come last.
          const p = pointer.current;
          source = p ? shapeAt(shapes, p.x, p.y) : null;
          for (const a of source ? [] : sceneShapes(scene.active() ?? [], o.x, o.y)) {
            const q = interiorPoint(a.pts);
            source = shapeAt(shapes, q.x, q.y);
            if (source) break;
          }
          const index = datum ? items.indexOf(datum) : -1;
          source ??= index >= 0 ? largest(shapes.filter((s) => s.index === index)) : null;
          // Remember where the shape is: going back up gathers into whatever is drawn there.
          inside.current[depth] = source
            ? p && contains(source.pts, p.x, p.y)
              ? p
              : interiorPoint(source.pts)
            : null;
        }
        morph = {
          dir,
          shapes,
          source,
          point: dir === 'up' ? (inside.current[nextDepth] ?? null) : null,
          target: dir === 'up' ? (trail[nextDepth] ?? null) : null,
        };
      }
    }
    planned.current = { from: levelKey, dir, origin, focus, morph };
    // A press counts for the navigation it started only (not for a later `drillInto`).
    pointer.current = null;
    if (animate) snapshot();
    bump((n) => n + 1);
    setIds(next.slice());
  };

  const drillInto = (item: T) => {
    if (!canDrill(item)) return;
    navigate([...trail.map(idOf), idOf(item)], depth + 1, item);
  };
  const goTo = (target: number) => {
    const d = Math.max(0, Math.min(depth, Math.floor(target)));
    if (d === depth) return;
    navigate(trail.slice(0, d).map(idOf), d);
  };
  const up = (levels = 1) => goTo(depth - levels);
  const retry = () => {
    if (!levelKey) return;
    inflight.current.delete(levelKey);
    setLoaded((m) => {
      const n = new Map(m);
      n.delete(levelKey);
      return n;
    });
  };

  /** Copies the level as drawn now into the ghost layer, which fades it out. */
  const snapshot = () => {
    const level = levelRef.current;
    const ghost = ghostRef.current;
    if (!level || !ghost) return;
    stopTransition();
    const copy = level.cloneNode(true) as HTMLElement;
    // Canvas pixels are not cloned: paint them into the copies.
    const from = level.querySelectorAll('canvas');
    copy.querySelectorAll('canvas').forEach((c, i) => {
      const src = from[i];
      if (src && src.width && src.height) c.getContext('2d')?.drawImage(src, 0, 0);
    });
    copy.removeAttribute('id');
    for (const el of copy.querySelectorAll('[id]')) el.removeAttribute('id');
    for (const el of copy.querySelectorAll('[tabindex]')) el.setAttribute('tabindex', '-1');
    copy.style.width = `${level.offsetWidth}px`;
    copy.style.height = `${level.offsetHeight}px`;
    ghost.replaceChildren(copy);
  };

  const stopTransition = () => {
    for (const a of running.current) a.cancel();
    running.current = [];
    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = 0;
    if (waiting.current) clearTimeout(waiting.current.timer);
    waiting.current = null;
    ghostRef.current?.replaceChildren();
    overlayRef.current?.replaceChildren();
    const level = levelRef.current;
    if (level) {
      delete level.dataset.jcMorph;
      level.style.opacity = '';
    }
    if (stageRef.current) stageRef.current.style.overflow = '';
  };

  /** The level grows out of the origin while the copy of the old one fades through it. */
  const zoom = (dir: 'down' | 'up', origin: Origin) => {
    const level = levelRef.current;
    const ghost = ghostRef.current;
    const stage = stageRef.current;
    if (!level || !stage) return;
    const transformOrigin = `${origin.x}px ${origin.y}px`;
    const grow = [
      { opacity: 0, transform: 'scale(0.6)' },
      { opacity: 1, transform: 'scale(1)' },
    ];
    const through = [
      { opacity: 1, transform: 'scale(1)' },
      { opacity: 0, transform: 'scale(1.4)' },
    ];
    const timing = { duration, easing: EASING };
    level.style.transformOrigin = transformOrigin;
    stage.style.overflow = 'hidden';
    const enter = level.animate(dir === 'down' ? grow : through.slice().reverse(), timing);
    const animations = [enter];
    const copy = ghost?.firstElementChild as HTMLElement | null;
    if (copy && typeof copy.animate === 'function') {
      copy.style.transformOrigin = transformOrigin;
      animations.push(
        copy.animate(dir === 'down' ? through : grow.slice().reverse(), {
          ...timing,
          fill: 'forwards',
        }),
      );
    }
    running.current = animations;
    enter.onfinish = () => {
      if (running.current !== animations) return;
      stopTransition();
    };
  };

  /** Draws shapes into the overlay as they stand (the first frame, before the chart is in). */
  const drawStill = (shapes: readonly MorphShape[]) => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    overlay.replaceChildren(
      ...shapes.map((s) => {
        const el = document.createElementNS(SVG_NS, 'path');
        el.setAttribute('d', pathOf(s.pts));
        el.style.fill = s.color;
        el.style.opacity = String(s.opacity);
        return el;
      }),
    );
  };

  /** The morph could not run (no chart drawn in time, too many marks): zoom instead. */
  const giveUp = (dir: 'down' | 'up', origin: Origin) => {
    if (waiting.current) clearTimeout(waiting.current.timer);
    waiting.current = null;
    overlayRef.current?.replaceChildren();
    const level = levelRef.current;
    if (level) {
      delete level.dataset.jcMorph;
      level.style.opacity = '';
    }
    const copy = ghostRef.current?.firstElementChild as HTMLElement | null;
    if (copy) delete copy.dataset.jcMorph;
    zoom(dir, origin);
  };

  /** Starts the morph once the new level's chart has published its scene. */
  const tryStart = (): boolean => {
    const wait = waiting.current;
    const level = levelRef.current;
    const overlay = overlayRef.current;
    if (!wait || !level || !overlay) return false;
    const scene = currentScene();
    if (!scene) return false;
    const { morph, origin } = wait;
    clearTimeout(wait.timer);
    waiting.current = null;
    const o = offsetOf(scene.element);
    const now = sceneShapes(scene.marks, o.x, o.y);
    let pairs: MorphPair[];
    let faders: MorphShape[];
    let pivot: MorphShape;
    if (morph.dir === 'down') {
      if (!now.length || now.length > MAX_PIECES) {
        giveUp(morph.dir, origin);
        return true;
      }
      const source = morph.source ?? dot(origin.x, origin.y, now[0]!.color);
      pivot = source;
      pairs = planMorph(source, now);
      faders = morph.shapes.filter((s) => s !== source);
    } else {
      if (morph.shapes.length > MAX_PIECES || now.length > MAX_SHAPES) {
        giveUp(morph.dir, origin);
        return true;
      }
      const index = morph.target ? itemsRef.current.indexOf(morph.target) : -1;
      const at = morph.point;
      const target =
        (at ? shapeAt(now, at.x, at.y) : null) ??
        (index >= 0 ? largest(now.filter((s) => s.index === index)) : null) ??
        dot(origin.x, origin.y, morph.shapes[0]!.color);
      pivot = target;
      pairs = planMorph(target, morph.shapes, true);
      faders = now.filter((s) => s !== target);
    }
    play(morph.dir, pairs, faders, pivot);
    return true;
  };
  tryStartRef.current = tryStart;

  /** Runs the morph frame by frame in the overlay, then hands over to the chart. */
  const play = (
    dir: 'down' | 'up',
    pairs: MorphPair[],
    faders: MorphShape[],
    pivot: MorphShape,
  ) => {
    const overlay = overlayRef.current!;
    const level = levelRef.current!;
    const total = morphDuration;
    const mixOk = supportsColorMix();
    const c = center(pivot.pts);
    // Other marks drift away from the clicked one as they fade (and drift back on the way up).
    const fadeEls = faders.map((s) => {
      const el = document.createElementNS(SVG_NS, 'path');
      el.setAttribute('d', pathOf(s.pts));
      el.style.fill = s.color;
      el.style.transformOrigin = `${c.x}px ${c.y}px`;
      return el;
    });
    const pieceEls = pairs.map(() => document.createElementNS(SVG_NS, 'path'));
    overlay.replaceChildren(...fadeEls, ...pieceEls);

    const timing = (delay: number, length: number): KeyframeAnimationOptions => ({
      duration: total * length,
      delay: total * delay,
      easing: EASING,
      fill: 'both',
    });
    const animations: Animation[] = [
      level.animate([{ opacity: 0 }, { opacity: 1 }], timing(0.3, 0.5)),
    ];
    const copy = ghostRef.current?.firstElementChild as HTMLElement | null;
    if (copy && typeof copy.animate === 'function') {
      animations.push(copy.animate([{ opacity: 1 }, { opacity: 0 }], timing(0, 0.45)));
    }
    level.style.opacity = '';
    running.current = animations;

    const render = (t: number) => {
      for (let i = 0; i < faders.length; i++) {
        const s = faders[i]!;
        const k = dir === 'down' ? 1 - smooth(t / 0.5) : smooth((t - 0.45) / 0.55);
        const el = fadeEls[i]!;
        el.style.opacity = String(s.opacity * k);
        el.style.transform = `scale(${1 + 0.08 * (1 - k)})`;
      }
      for (let i = 0; i < pairs.length; i++) {
        const p = pairs[i]!;
        const local = Math.max(0, Math.min(1, (t - p.delay * STAGGER) / (1 - STAGGER)));
        // Pieces flying apart land with a small settle; gathering into one shape they do not.
        const g = settle(local, dir === 'down' ? 1.1 : 0);
        const k = smooth(local);
        const el = pieceEls[i]!;
        el.setAttribute('d', between(p.from, p.to, g));
        el.style.fill = mix(p.fromColor, p.toColor, k, mixOk);
        el.style.opacity = String(p.fromOpacity + (p.toOpacity - p.fromOpacity) * k);
      }
    };
    let startAt = -1;
    const step = (time: number) => {
      if (startAt < 0) startAt = time;
      const t = Math.min(1, (time - startAt) / total);
      render(t);
      if (t < 1) {
        frame.current = requestAnimationFrame(step);
        return;
      }
      frame.current = 0;
      finish();
    };
    const finish = () => {
      if (running.current !== animations) return;
      stopTransition();
      // Labels inside the marks come in once the marks are in place.
      for (const el of level.querySelectorAll<SVGElement>('.jc-labels')) {
        el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: EASING });
      }
    };
    render(0);
    frame.current = requestAnimationFrame(step);
  };

  // Play the planned transition once the new level is in the DOM (dropped when the level
  // did not change: a controlled path that ignored the navigation).
  useIsomorphicLayoutEffect(() => {
    const plan = planned.current;
    planned.current = null;
    const level = levelRef.current;
    // Keyboard focus follows the level. A level still loading has nothing to focus yet: it
    // takes the focus once it has, unless the focus went somewhere else meanwhile.
    if (plan) focusLater.current = plan.focus && plan.from !== levelKey;
    if (focusLater.current && level) {
      const active = level.ownerDocument.activeElement;
      const lost = !active || active === level.ownerDocument.body;
      const target = level.querySelector<HTMLElement>('.jc-layers[tabindex="0"], [tabindex="0"]');
      if (target && (plan || lost)) target.focus();
      if (target || !lost) focusLater.current = false;
    }
    if (!plan) return;
    if (plan.from === levelKey) {
      stopTransition();
      return;
    }
    const ghost = ghostRef.current;
    const stage = stageRef.current;
    if (!animate || !level || !stage || typeof level.animate !== 'function') {
      ghost?.replaceChildren();
      return;
    }
    const origin = plan.origin ?? centerOf() ?? { x: 0, y: 0 };
    if (!plan.morph) {
      zoom(plan.dir, origin);
      return;
    }
    // Morph: hide the marks of both levels (the overlay draws them) until the new chart is in.
    level.dataset.jcMorph = '';
    level.style.opacity = '0';
    const copy = ghost?.firstElementChild as HTMLElement | null;
    if (copy) copy.dataset.jcMorph = '';
    drawStill(plan.morph.shapes);
    const morph = plan.morph;
    waiting.current = {
      morph,
      origin,
      timer: window.setTimeout(() => giveUp(morph.dir, origin), WAIT_MS),
    };
    tryStart();
  });

  useEffect(
    () => () => {
      for (const a of running.current) a.cancel();
      if (frame.current) cancelAnimationFrame(frame.current);
      if (waiting.current) clearTimeout(waiting.current.timer);
    },
    [],
  );

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointer.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    pointer.current = null;
    if (e.key !== 'Backspace' || !depth || e.defaultPrevented) return;
    const t = e.target as HTMLElement;
    if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    e.preventDefault();
    up();
  };

  const level: DrillDownLevel<T> = {
    items,
    depth,
    path: trail,
    parent,
    drill: {
      onClick: (event) => {
        const item = event.datum;
        if (!item) return;
        if (canDrill(item)) drillInto(item);
        else props.onLeafClick?.(item, trail);
      },
      loading: state === 'loading',
      error: state === 'error',
      onRetry: state === 'error' ? retry : undefined,
    },
    canDrill,
    drillInto,
    up,
    goTo,
  };

  const rootName = props.rootLabel ?? texts.all;
  const names = [rootName, ...trail.map(label)];
  const announcement =
    state === 'ready' ? texts.drillLevel(names.at(-1) as string, items.length) : messages.loading;

  return (
    <div
      ref={rootRef}
      className={`jc-root jc-drilldown${props.className ? ` ${props.className}` : ''}`}
      data-jc-theme={normalizeTheme(themeInput).mode}
      style={{ ...themeInlineVars(themeInput), ...props.style }}
      onKeyDown={onKeyDown}
    >
      <ChartStyles />
      {props.breadcrumbs === false ? null : (
        <Breadcrumbs
          label={texts.drilldown}
          names={names}
          backLabel={texts.back}
          back={depth > 0}
          onBack={() => up()}
          onSelect={goTo}
          style={{ minHeight: 28, marginBottom: 8 }}
        />
      )}
      <div ref={stageRef} style={{ position: 'relative' }} onPointerDownCapture={onPointerDown}>
        <div
          ref={ghostRef}
          aria-hidden="true"
          style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}
        />
        <div ref={levelRef} key={levelKey} data-jc-depth={depth}>
          <DrillSceneContext.Provider value={host}>
            {props.render(level)}
          </DrillSceneContext.Provider>
        </div>
        <svg
          ref={overlayRef}
          className="jc-morph"
          width="100%"
          height="100%"
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        />
      </div>
      <div className="jc-sr-only" aria-live="polite" aria-atomic="true">
        {/* Silent on the first render only: going back up to the top is announced too. */}
        {depth > 0 || state !== 'ready' || moves > 0 ? announcement : ''}
      </div>
    </div>
  );
}
