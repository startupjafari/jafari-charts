import { getMessages, type ChartMessages } from '@startupjafari/charts-core';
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
import { useIsomorphicLayoutEffect } from '../../internal/env';
import { useChartConfig, type AnimationOptions } from '../../providers/ChartProvider';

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

export interface DrillDownProps<T extends object> {
  /** Top-level items. Nested items sit in `childrenKey` or come from `loadChildren`. */
  data: readonly T[];
  /** Draws a level, usually as a chart: `({ items, depth, drill }) => <PieChart data={items} {...drill} />`. */
  render: (level: DrillDownLevel<T>) => ReactNode;
  /** Field naming an item in the breadcrumbs. Default `"name"`. */
  labelKey?: keyof T & string;
  /** Field holding an item's children. Default `"children"`. */
  childrenKey?: keyof T & string;
  /** Field identifying an item among its siblings in `path`. Default: `labelKey`. */
  idKey?: keyof T & string;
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
  onPathChange?: (path: string[]) => void;
  /** Called when an item without children is clicked. */
  onLeafClick?: (item: T, path: readonly T[]) => void;
  /** Label of the top level in the breadcrumbs. Default: the localised "All". */
  rootLabel?: string;
  /** Show the back button and breadcrumbs above the level. Default true. */
  breadcrumbs?: boolean;
  texts?: Partial<DrillDownTexts>;
  locale?: string;
  messages?: Partial<ChartMessages>;
  theme?: ThemeInput;
  /** `false` disables the transition between levels; `duration` tunes it (default 320 ms). */
  animation?: boolean | AnimationOptions;
  className?: string;
  style?: CSSProperties;
}

type Loaded<T> = { status: 'ready'; items: readonly T[] } | { status: 'error'; error: unknown };

interface Origin {
  x: number;
  y: number;
}

const DEFAULT_DURATION = 320;
const EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const SEP = '\u0000';

/**
 * Drill-down between charts: clicking an item of a level shows its children as the next
 * level, drawn by `render` — a pie of faculties, then a bar chart of a faculty's groups,
 * and so on to any depth. Breadcrumbs and a back button (also Backspace) go back up; the
 * path can be controlled (`path`, e.g. kept in the URL). Children are nested in the data
 * or loaded on demand (`loadChildren`). The new level grows out of the clicked point while
 * the old one fades through it; going up reverses it.
 */
export function DrillDown<T extends object>(props: DrillDownProps<T>) {
  const config = useChartConfig();
  const labelKey = props.labelKey ?? ('name' as keyof T & string);
  const childrenKey = props.childrenKey ?? ('children' as keyof T & string);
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
  const animate = anim !== false && !reducedMotion;
  const duration = (typeof anim === 'object' ? anim.duration : undefined) ?? DEFAULT_DURATION;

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
  /** The transition planned by the last navigation, played once the new level is drawn. */
  const planned = useRef<{
    from: string;
    dir: 'down' | 'up';
    origin: Origin | null;
    focus: boolean;
  } | null>(null);
  const running = useRef<Animation[]>([]);
  // Re-renders after every navigation, also when a controlled `path` does not follow it.
  const [, bump] = useState(0);

  const center = (): Origin | null => {
    const el = stageRef.current;
    return el ? { x: el.clientWidth / 2, y: el.clientHeight / 2 } : null;
  };

  const navigate = (next: readonly string[], nextDepth: number) => {
    const dir = nextDepth > depth ? 'down' : 'up';
    if (dir === 'down') origins.current[depth] = pointer.current ?? center() ?? { x: 0, y: 0 };
    const origin =
      dir === 'down' ? (origins.current[depth] ?? null) : (origins.current[nextDepth] ?? center());
    const root = rootRef.current;
    const focus = !!root && root.contains(root.ownerDocument.activeElement);
    planned.current = { from: levelKey, dir, origin, focus };
    if (animate) snapshot();
    bump((n) => n + 1);
    setIds(next.slice());
  };

  const drillInto = (item: T) => {
    if (!canDrill(item)) return;
    navigate([...trail.map(idOf), idOf(item)], depth + 1);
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
    ghostRef.current?.replaceChildren();
    if (stageRef.current) stageRef.current.style.overflow = '';
  };

  // Play the planned transition once the new level is in the DOM (dropped when the level
  // did not change: a controlled path that ignored the navigation).
  useIsomorphicLayoutEffect(() => {
    const plan = planned.current;
    planned.current = null;
    if (!plan) return;
    if (plan.from === levelKey) {
      stopTransition();
      return;
    }
    const level = levelRef.current;
    const ghost = ghostRef.current;
    const stage = stageRef.current;
    if (plan.focus && level) {
      level.querySelector<HTMLElement>('.jc-layers[tabindex="0"], [tabindex="0"]')?.focus();
    }
    if (!animate || !level || !stage || typeof level.animate !== 'function') {
      ghost?.replaceChildren();
      return;
    }
    const origin = plan.origin ?? center() ?? { x: 0, y: 0 };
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
    const enter = level.animate(plan.dir === 'down' ? grow : through.slice().reverse(), timing);
    const animations = [enter];
    const copy = ghost?.firstElementChild as HTMLElement | null;
    if (copy && typeof copy.animate === 'function') {
      copy.style.transformOrigin = transformOrigin;
      animations.push(
        copy.animate(plan.dir === 'down' ? through : grow.slice().reverse(), {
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
  });

  useEffect(
    () => () => {
      for (const a of running.current) a.cancel();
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
          {props.render(level)}
        </div>
      </div>
      <div className="jc-sr-only" aria-live="polite" aria-atomic="true">
        {depth > 0 || state !== 'ready' ? announcement : ''}
      </div>
    </div>
  );
}
