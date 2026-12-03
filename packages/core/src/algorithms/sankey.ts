// ---------------------------------------------------------------------------------------------
// Sankey layout: layers by longest path, node breadths by iterative relaxation (after
// Kelly, Ware & d3-sankey), links stacked at both ends. No dependencies.
// ---------------------------------------------------------------------------------------------

/** @internal */
export interface SankeyLinkInput {
  /** Index of the node the flow leaves. */
  source: number;
  /** Index of the node the flow enters. */
  target: number;
  value: number;
}

/** @internal */
export type SankeyAlign = 'justify' | 'left' | 'right' | 'center';

/** @internal */
export interface SankeyLayoutOptions {
  /** Length along the flow (columns are spread over it), px. */
  along: number;
  /** Length across the flow (nodes are stacked in it), px. */
  across: number;
  /** Thickness of a node along the flow, px (default 12). */
  nodeWidth?: number;
  /** Gap between nodes of a column, px (default 10; shrinks when a column is crowded). */
  nodePadding?: number;
  /** Column of nodes without outgoing or incoming flows (default `justify`). */
  align?: SankeyAlign;
  /** Relaxation passes (default 6). */
  iterations?: number;
}

/** @internal */
export interface SankeyNodeLayout {
  index: number;
  /** Column (0 = first). */
  layer: number;
  /** Larger of the incoming and outgoing totals. */
  value: number;
  incoming: number;
  outgoing: number;
  /** Link indices (into the input) entering and leaving the node, in stacking order. */
  inLinks: number[];
  outLinks: number[];
  /** Extent along the flow, px. */
  a0: number;
  a1: number;
  /** Extent across the flow, px. */
  b0: number;
  b1: number;
}

/** @internal */
export interface SankeyLinkLayout {
  /** Index in the input. */
  index: number;
  source: number;
  target: number;
  value: number;
  /** Breadth of the band, px. */
  width: number;
  /** Centre of the band across the flow at the source and at the target, px. */
  b0: number;
  b1: number;
}

/** @internal */
export interface SankeyLayout {
  /** Every input node; nodes without flows have `value` 0 and `layer` -1. */
  nodes: SankeyNodeLayout[];
  /** Drawn links (valid, positive, acyclic), input order. */
  links: SankeyLinkLayout[];
  /** Input indices of links dropped because they close a cycle. */
  cycles: number[];
  /** Node indices per column, ordered across the flow. */
  layers: number[][];
  /** Px per value unit across the flow. */
  scale: number;
}

/** @internal */
export function sankeyLayout(
  nodeCount: number,
  input: readonly SankeyLinkInput[],
  options: SankeyLayoutOptions,
): SankeyLayout {
  const along = Math.max(0, options.along);
  const across = Math.max(0, options.across);
  const nodeWidth = Math.max(1, Math.min(options.nodeWidth ?? 12, along));
  const align = options.align ?? 'justify';
  const iterations = Math.max(0, Math.round(options.iterations ?? 6));
  const n = Math.max(0, Math.floor(nodeCount));

  // ---- 1. Valid links, then drop the ones that close a cycle (depth-first back edges) ------
  const valid: number[] = [];
  input.forEach((l, i) => {
    if (
      Number.isInteger(l.source) &&
      Number.isInteger(l.target) &&
      l.source >= 0 &&
      l.target >= 0 &&
      l.source < n &&
      l.target < n &&
      l.source !== l.target &&
      Number.isFinite(l.value) &&
      l.value > 0
    )
      valid.push(i);
  });
  const outs: number[][] = Array.from({ length: n }, () => []);
  for (const i of valid) outs[(input[i] as SankeyLinkInput).source]?.push(i);
  const state = new Uint8Array(n); // 0 new, 1 on stack, 2 done
  const dropped = new Set<number>();
  for (let s = 0; s < n; s++) {
    if (state[s]) continue;
    // Iterative DFS: [node, next out-link position].
    const stack: Array<[number, number]> = [[s, 0]];
    state[s] = 1;
    while (stack.length) {
      const top = stack[stack.length - 1] as [number, number];
      const list = outs[top[0]] as number[];
      if (top[1] >= list.length) {
        state[top[0]] = 2;
        stack.pop();
        continue;
      }
      const li = list[top[1]++] as number;
      const t = (input[li] as SankeyLinkInput).target;
      if (state[t] === 1) dropped.add(li);
      else if (state[t] === 0) {
        state[t] = 1;
        stack.push([t, 0]);
      }
    }
  }
  const kept = valid.filter((i) => !dropped.has(i));

  // ---- 2. Node values -----------------------------------------------------------------------
  const nodes: SankeyNodeLayout[] = Array.from({ length: n }, (_, index) => ({
    index,
    layer: -1,
    value: 0,
    incoming: 0,
    outgoing: 0,
    inLinks: [],
    outLinks: [],
    a0: 0,
    a1: 0,
    b0: 0,
    b1: 0,
  }));
  for (const i of kept) {
    const l = input[i] as SankeyLinkInput;
    const s = nodes[l.source] as SankeyNodeLayout;
    const t = nodes[l.target] as SankeyNodeLayout;
    s.outgoing += l.value;
    s.outLinks.push(i);
    t.incoming += l.value;
    t.inLinks.push(i);
  }
  for (const node of nodes) node.value = Math.max(node.incoming, node.outgoing);
  const live = nodes.filter((d) => d.value > 0);

  // ---- 3. Layers (longest path from the sources, and to the sinks) ---------------------------
  const depth = new Int32Array(n);
  const height = new Int32Array(n);
  const indegree = new Int32Array(n);
  for (const i of kept) {
    const t = (input[i] as SankeyLinkInput).target;
    indegree[t] = (indegree[t] as number) + 1;
  }
  const topo: number[] = [];
  for (const d of live) if (indegree[d.index] === 0) topo.push(d.index);
  for (let k = 0; k < topo.length; k++) {
    const v = topo[k] as number;
    for (const li of (nodes[v] as SankeyNodeLayout).outLinks) {
      const t = (input[li] as SankeyLinkInput).target;
      depth[t] = Math.max(depth[t] as number, (depth[v] as number) + 1);
      indegree[t] = (indegree[t] as number) - 1;
      if (indegree[t] === 0) topo.push(t);
    }
  }
  for (let k = topo.length - 1; k >= 0; k--) {
    const v = topo[k] as number;
    for (const li of (nodes[v] as SankeyNodeLayout).outLinks) {
      const t = (input[li] as SankeyLinkInput).target;
      height[v] = Math.max(height[v] as number, (height[t] as number) + 1);
    }
  }
  let maxDepth = 0;
  for (const d of live) maxDepth = Math.max(maxDepth, depth[d.index] as number);
  for (const d of live) {
    const i = d.index;
    const dep = depth[i] as number;
    switch (align) {
      case 'left':
        d.layer = dep;
        break;
      case 'right':
        d.layer = maxDepth - (height[i] as number);
        break;
      case 'center': {
        if (d.inLinks.length) d.layer = dep;
        else {
          let m = maxDepth + 1;
          for (const li of d.outLinks)
            m = Math.min(m, depth[(input[li] as SankeyLinkInput).target] as number);
          d.layer = d.outLinks.length ? Math.max(0, m - 1) : 0;
        }
        break;
      }
      default:
        d.layer = d.outLinks.length ? dep : maxDepth;
    }
  }
  const layerCount = live.length ? Math.max(...live.map((d) => d.layer)) + 1 : 0;
  const layers: number[][] = Array.from({ length: layerCount }, () => []);
  for (const d of live) layers[d.layer]?.push(d.index);

  // ---- 4. Positions along the flow and the value scale ---------------------------------------
  const step = layerCount > 1 ? (along - nodeWidth) / (layerCount - 1) : 0;
  for (const d of live) {
    d.a0 = layerCount > 1 ? d.layer * step : (along - nodeWidth) / 2;
    d.a1 = d.a0 + nodeWidth;
  }
  const maxNodes = layers.reduce((m, c) => Math.max(m, c.length), 0);
  const pad = Math.max(
    0,
    Math.min(options.nodePadding ?? 10, maxNodes > 1 ? across / (maxNodes - 1) / 2 : across),
  );
  let scale = Number.POSITIVE_INFINITY;
  for (const col of layers) {
    let sum = 0;
    for (const i of col) sum += (nodes[i] as SankeyNodeLayout).value;
    if (sum > 0) scale = Math.min(scale, (across - (col.length - 1) * pad) / sum);
  }
  if (!Number.isFinite(scale) || scale < 0) scale = 0;

  // ---- 5. Initial breadths: stacked in input order, slack spread evenly ----------------------
  for (const col of layers) {
    let b = 0;
    for (const i of col) {
      const d = nodes[i] as SankeyNodeLayout;
      d.b0 = b;
      d.b1 = b + d.value * scale;
      b = d.b1 + pad;
    }
    const slack = (across - b + pad) / (col.length + 1);
    col.forEach((i, k) => {
      const d = nodes[i] as SankeyNodeLayout;
      d.b0 += slack * (k + 1);
      d.b1 += slack * (k + 1);
    });
  }

  // ---- 6. Relaxation: move nodes towards the weighted centre of their neighbours -------------
  const centre = (d: SankeyNodeLayout) => (d.b0 + d.b1) / 2;
  const topToBottom = (col: number[], start: number, from: number, alpha: number) => {
    let y = start;
    for (let k = from; k < col.length; k++) {
      const d = nodes[col[k] as number] as SankeyNodeLayout;
      const dy = (y - d.b0) * alpha;
      if (dy > 1e-6) {
        d.b0 += dy;
        d.b1 += dy;
      }
      y = d.b1 + pad;
    }
  };
  const bottomToTop = (col: number[], start: number, from: number, alpha: number) => {
    let y = start;
    for (let k = from; k >= 0; k--) {
      const d = nodes[col[k] as number] as SankeyNodeLayout;
      const dy = (d.b1 - y) * alpha;
      if (dy > 1e-6) {
        d.b0 -= dy;
        d.b1 -= dy;
      }
      y = d.b0 - pad;
    }
  };
  const resolve = (col: number[], alpha: number) => {
    if (!col.length) return;
    const mid = col.length >> 1;
    const subject = nodes[col[mid] as number] as SankeyNodeLayout;
    bottomToTop(col, subject.b0 - pad, mid - 1, alpha);
    topToBottom(col, subject.b1 + pad, mid + 1, alpha);
    bottomToTop(col, across, col.length - 1, alpha);
    topToBottom(col, 0, 0, alpha);
  };
  const byBreadth = (a: number, b: number) =>
    (nodes[a] as SankeyNodeLayout).b0 - (nodes[b] as SankeyNodeLayout).b0 || a - b;
  const relax = (col: number[], incoming: boolean, alpha: number, beta: number) => {
    for (const i of col) {
      const d = nodes[i] as SankeyNodeLayout;
      const list = incoming ? d.inLinks : d.outLinks;
      let weight = 0;
      let sum = 0;
      for (const li of list) {
        const l = input[li] as SankeyLinkInput;
        const other = nodes[incoming ? l.source : l.target] as SankeyNodeLayout;
        sum += centre(other) * l.value;
        weight += l.value;
      }
      if (!(weight > 0)) continue;
      const dy = (sum / weight - centre(d)) * alpha;
      d.b0 += dy;
      d.b1 += dy;
    }
    col.sort(byBreadth);
    resolve(col, beta);
  };
  for (let it = 0; it < iterations; it++) {
    const alpha = 0.99 ** it;
    const beta = Math.max(1 - alpha, (it + 1) / iterations);
    for (let c = layers.length - 2; c >= 0; c--) relax(layers[c] as number[], false, alpha, beta);
    for (let c = 1; c < layers.length; c++) relax(layers[c] as number[], true, alpha, beta);
  }
  for (const col of layers) {
    col.sort(byBreadth);
    resolve(col, 1);
  }

  // ---- 7. Links stacked at both ends, ordered by the node at the other end -------------------
  const links: SankeyLinkLayout[] = [];
  const linkOf = new Map<number, SankeyLinkLayout>();
  for (const i of kept) {
    const l = input[i] as SankeyLinkInput;
    const link: SankeyLinkLayout = {
      index: i,
      source: l.source,
      target: l.target,
      value: l.value,
      width: l.value * scale,
      b0: 0,
      b1: 0,
    };
    links.push(link);
    linkOf.set(i, link);
  }
  const by = (end: 'source' | 'target') => (a: number, b: number) => {
    const na = nodes[(linkOf.get(a) as SankeyLinkLayout)[end]] as SankeyNodeLayout;
    const nb = nodes[(linkOf.get(b) as SankeyLinkLayout)[end]] as SankeyNodeLayout;
    return na.b0 - nb.b0 || a - b;
  };
  for (const d of live) {
    d.outLinks.sort(by('target'));
    d.inLinks.sort(by('source'));
    let b = d.b0;
    for (const li of d.outLinks) {
      const link = linkOf.get(li) as SankeyLinkLayout;
      link.b0 = b + link.width / 2;
      b += link.width;
    }
    b = d.b0;
    for (const li of d.inLinks) {
      const link = linkOf.get(li) as SankeyLinkLayout;
      link.b1 = b + link.width / 2;
      b += link.width;
    }
  }

  return { nodes, links, cycles: [...dropped].sort((a, b) => a - b), layers, scale };
}
