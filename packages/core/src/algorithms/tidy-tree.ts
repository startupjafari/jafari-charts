// ---------------------------------------------------------------------------------------------
// Tidy tree layout (Reingold–Tilford, in linear time after Buchheim, Jünger & Leipert 2002):
// parents centred over their children, subtrees as close as `separation` allows, mirror
// symmetric. Works on an index tree, so callers keep their own node objects.
// ---------------------------------------------------------------------------------------------

interface W {
  /** Node index in the caller's tree (-1 for the virtual root above the real one). */
  id: number;
  parent: W | null;
  children: W[];
  /** Position among siblings. */
  i: number;
  /** Default ancestor (apportion). */
  A: W | null;
  /** Ancestor pointer. */
  a: W;
  /** Preliminary x. */
  z: number;
  /** Modifier. */
  m: number;
  /** Change and shift (executed lazily). */
  c: number;
  s: number;
  /** Thread. */
  t: W | null;
}

const make = (id: number, i: number): W => {
  const w = {
    id,
    parent: null,
    children: [],
    i,
    A: null,
    z: 0,
    m: 0,
    c: 0,
    s: 0,
    t: null,
  } as unknown as W;
  w.a = w;
  return w;
};

const nextLeft = (v: W): W | null => (v.children.length ? (v.children[0] as W) : v.t);
const nextRight = (v: W): W | null => (v.children.length ? (v.children.at(-1) as W) : v.t);

function moveSubtree(wm: W, wp: W, shift: number): void {
  const change = shift / (wp.i - wm.i);
  wp.c -= change;
  wp.s += shift;
  wm.c += change;
  wp.z += shift;
  wp.m += shift;
}

function executeShifts(v: W): void {
  let shift = 0;
  let change = 0;
  for (let i = v.children.length - 1; i >= 0; i--) {
    const w = v.children[i] as W;
    w.z += shift;
    w.m += shift;
    change += w.c;
    shift += w.s + change;
  }
}

/**
 * Breadth positions of a tidy tree, in separation units (siblings 1 apart by default).
 * `children[i]` lists the child indices of node `i` in order; nodes not reachable from
 * `root` get NaN. The root is at 0. `separation(a, b)` is the minimum distance between
 * the neighbouring nodes `a` (left) and `b` (right) of one level (default: 1 for siblings,
 * 2 for cousins).
 *
 * @internal
 */
export function tidyTree(
  children: readonly (readonly number[])[],
  root: number,
  separation?: (a: number, b: number) => number,
): Float64Array {
  let count = children.length;
  for (const list of children) for (const c of list) count = Math.max(count, c + 1);
  const out = new Float64Array(count).fill(Number.NaN);
  if (root < 0 || root >= count) return out;
  const parentOf = new Int32Array(count).fill(-1);
  const sep = separation ?? ((a: number, b: number) => (parentOf[a] === parentOf[b] ? 1 : 2));

  // Wrap the tree (iteratively: deep trees must not overflow the stack).
  const top = make(root, 0);
  const virtual = make(-1, 0);
  virtual.children = [top];
  top.parent = virtual;
  const pre: W[] = [];
  const stack: W[] = [top];
  while (stack.length) {
    const w = stack.pop() as W;
    pre.push(w);
    const kids = children[w.id] ?? [];
    w.children = kids.map((c, i) => {
      const k = make(c, i);
      k.parent = w;
      parentOf[c] = w.id;
      return k;
    });
    for (let i = w.children.length - 1; i >= 0; i--) stack.push(w.children[i] as W);
  }

  const apportion = (v: W, w: W | null, ancestor: W): W => {
    if (!w) return ancestor;
    let vip: W | null = v;
    let vop: W = v;
    let vim: W | null = w;
    let vom: W = (v.parent as W).children[0] as W;
    let sip = vip.m;
    let sop = vop.m;
    let sim = vim.m;
    let som = vom.m;
    for (;;) {
      vim = nextRight(vim);
      vip = nextLeft(vip);
      if (!vim || !vip) break;
      vom = nextLeft(vom) as W;
      vop = nextRight(vop) as W;
      vop.a = v;
      const shift = vim.z + sim - vip.z - sip + sep(vim.id, vip.id);
      if (shift > 0) {
        const anc: W = vim.a.parent === v.parent ? vim.a : ancestor;
        moveSubtree(anc, v, shift);
        sip += shift;
        sop += shift;
      }
      sim += vim.m;
      sip += vip.m;
      som += vom.m;
      sop += vop.m;
    }
    if (vim && !nextRight(vop)) {
      vop.t = vim;
      vop.m += sim - sop;
    }
    if (vip && !nextLeft(vom)) {
      vom.t = vip;
      vom.m += sip - som;
      return v;
    }
    return ancestor;
  };

  // First walk: post-order, left to right (the reverse of a right-to-left pre-order).
  const rightFirst: W[] = [];
  const todo: W[] = [top];
  while (todo.length) {
    const w = todo.pop() as W;
    rightFirst.push(w);
    for (const c of w.children) todo.push(c);
  }
  for (let k = rightFirst.length - 1; k >= 0; k--) {
    const v = rightFirst[k] as W;
    const siblings = (v.parent as W).children;
    const w = v.i ? (siblings[v.i - 1] as W) : null;
    if (v.children.length) {
      executeShifts(v);
      const mid = ((v.children[0] as W).z + (v.children.at(-1) as W).z) / 2;
      if (w) {
        v.z = w.z + sep(v.id, w.id);
        v.m = v.z - mid;
      } else v.z = mid;
    } else if (w) v.z = w.z + sep(v.id, w.id);
    const parent = v.parent as W;
    parent.A = apportion(v, w, parent.A ?? (siblings[0] as W));
  }
  // Second walk: pre-order, accumulating modifiers.
  virtual.m = -top.z;
  for (const v of pre) {
    const parent = v.parent as W;
    out[v.id] = v.z + parent.m;
    v.m += parent.m;
  }
  return out;
}
