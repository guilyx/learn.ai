/**
 * A small CART decision tree (Gini impurity, axis-aligned thresholds) for the chapter's visuals.
 * It makes the same choices as the project's Python solution: thresholds are midpoints between
 * neighbouring distinct values, features are tried in order, thresholds from low to high, and only
 * a strictly lower weighted impurity replaces the best so far. A node stops splitting when it is pure,
 * at max depth, or when no split lowers its impurity.
 */

export interface TreeLeaf {
  kind: "leaf";
  id: number;
  depth: number;
  /** training examples per class that reached this node */
  counts: number[];
  n: number;
  label: number;
}

export interface TreeSplit {
  kind: "split";
  id: number;
  depth: number;
  counts: number[];
  n: number;
  /** majority class here (what it would say if it stopped) */
  label: number;
  feature: number;
  threshold: number;
  /** x[feature] <= threshold */
  left: TreeNode;
  right: TreeNode;
  /** impurity decrease × n (for feature importance) */
  gain: number;
}

export type TreeNode = TreeLeaf | TreeSplit;

export interface GrowOptions {
  nClasses: number;
  maxDepth?: number;
  /** smallest number of training examples allowed in a leaf */
  minLeaf?: number;
  /** pick which features a node may look at (random forests); default: all */
  features?: () => number[];
}

export function giniOf(counts: number[]) {
  let n = 0;
  for (const c of counts) n += c;
  if (n === 0) return 0;
  let s = 0;
  for (const c of counts) s += (c / n) ** 2;
  return 1 - s;
}

export function countsOf(y: number[], nClasses: number) {
  const c = new Array(nClasses).fill(0);
  for (const v of y) c[v]++;
  return c;
}

export function argmax(a: number[]) {
  let best = 0;
  for (let i = 1; i < a.length; i++) if (a[i] > a[best]) best = i;
  return best;
}

/** Weighted Gini of every candidate threshold on one feature, low to high. */
export function scanThresholds(xs: number[], ys: number[], nClasses: number, minLeaf = 1) {
  const order = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b]);
  const n = xs.length;
  const left = new Array(nClasses).fill(0);
  const right = countsOf(ys, nClasses);
  const out: { threshold: number; score: number; nl: number; nr: number }[] = [];
  for (let k = 0; k < n - 1; k++) {
    const i = order[k];
    left[ys[i]]++;
    right[ys[i]]--;
    const a = xs[i];
    const b = xs[order[k + 1]];
    if (a === b) continue;
    const nl = k + 1;
    const nr = n - nl;
    if (nl < minLeaf || nr < minLeaf) continue;
    const score = (nl * giniOf(left) + nr * giniOf(right)) / n;
    out.push({ threshold: (a + b) / 2, score, nl, nr });
  }
  return out;
}

export function bestThreshold(xs: number[], ys: number[], nClasses: number, minLeaf = 1) {
  let best: { threshold: number; score: number } | null = null;
  for (const c of scanThresholds(xs, ys, nClasses, minLeaf)) if (!best || c.score < best.score) best = c;
  return best;
}

export function growTree(X: number[][], y: number[], opts: GrowOptions): TreeNode {
  const { nClasses, maxDepth = 99, minLeaf = 1 } = opts;
  let nextId = 0;
  const grow = (idx: number[], depth: number): TreeNode => {
    const ys = idx.map((i) => y[i]);
    const counts = countsOf(ys, nClasses);
    const label = argmax(counts);
    const g = giniOf(counts);
    const id = nextId++;
    const leaf: TreeLeaf = { kind: "leaf", id, depth, counts, n: idx.length, label };
    if (depth >= maxDepth || g === 0 || idx.length < 2 * minLeaf) return leaf;
    const feats = opts.features ? opts.features() : X[0].map((_, f) => f);
    let best: { feature: number; threshold: number; score: number } | null = null;
    for (const f of feats) {
      const t = bestThreshold(
        idx.map((i) => X[i][f]),
        ys,
        nClasses,
        minLeaf,
      );
      if (t && (!best || t.score < best.score)) best = { feature: f, ...t };
    }
    if (!best || best.score >= g) return leaf;
    const L = idx.filter((i) => X[i][best.feature] <= best.threshold);
    const R = idx.filter((i) => X[i][best.feature] > best.threshold);
    const node: TreeSplit = {
      kind: "split",
      id,
      depth,
      counts,
      n: idx.length,
      label,
      feature: best.feature,
      threshold: best.threshold,
      gain: (g - best.score) * idx.length,
      left: grow(L, depth + 1),
      right: grow(R, depth + 1),
    };
    return node;
  };
  return grow(
    y.map((_, i) => i),
    0,
  );
}

/** The nodes visited from the root to the leaf for x. */
export function pathOf(tree: TreeNode, x: number[]): TreeNode[] {
  const out: TreeNode[] = [tree];
  let n = tree;
  while (n.kind === "split") {
    n = x[n.feature] <= n.threshold ? n.left : n.right;
    out.push(n);
  }
  return out;
}

export function predictTree(tree: TreeNode, x: number[]) {
  let n = tree;
  while (n.kind === "split") n = x[n.feature] <= n.threshold ? n.left : n.right;
  return n.label;
}

export function accuracyOf(tree: TreeNode, X: number[][], y: number[]) {
  let ok = 0;
  for (let i = 0; i < y.length; i++) if (predictTree(tree, X[i]) === y[i]) ok++;
  return y.length ? ok / y.length : 0;
}

export function nodesOf(tree: TreeNode): TreeNode[] {
  return tree.kind === "leaf" ? [tree] : [tree, ...nodesOf(tree.left), ...nodesOf(tree.right)];
}

export function leavesOf(tree: TreeNode): TreeLeaf[] {
  return nodesOf(tree).filter((n): n is TreeLeaf => n.kind === "leaf");
}

export function depthOf(tree: TreeNode): number {
  return tree.kind === "leaf" ? 0 : 1 + Math.max(depthOf(tree.left), depthOf(tree.right));
}

/** Cut a tree back to a given depth (nodes at that depth become leaves). */
export function cutTree(tree: TreeNode, maxDepth: number): TreeNode {
  if (tree.kind === "leaf") return tree;
  if (tree.depth >= maxDepth) return { kind: "leaf", id: tree.id, depth: tree.depth, counts: tree.counts, n: tree.n, label: tree.label };
  return { ...tree, left: cutTree(tree.left, maxDepth), right: cutTree(tree.right, maxDepth) };
}

export type Box = { x0: number; x1: number; y0: number; y1: number };

/** For a tree on two features (0 = x, 1 = y): the box each leaf owns, inside `bounds`. */
export function leafBoxes(tree: TreeNode, bounds: Box, fx = 0, fy = 1): { leaf: TreeLeaf; box: Box }[] {
  const out: { leaf: TreeLeaf; box: Box }[] = [];
  const walk = (n: TreeNode, b: Box) => {
    if (n.kind === "leaf") {
      out.push({ leaf: n, box: b });
      return;
    }
    if (n.feature === fx) {
      walk(n.left, { ...b, x1: Math.min(b.x1, n.threshold) });
      walk(n.right, { ...b, x0: Math.max(b.x0, n.threshold) });
    } else if (n.feature === fy) {
      walk(n.left, { ...b, y1: Math.min(b.y1, n.threshold) });
      walk(n.right, { ...b, y0: Math.max(b.y0, n.threshold) });
    } else {
      walk(n.left, b);
      walk(n.right, b);
    }
  };
  walk(tree, bounds);
  return out.filter(({ box }) => box.x1 > box.x0 && box.y1 > box.y0);
}

/** The region of the (fx, fy) plane that reaches each node, inside `bounds`. */
export function nodeRegions(tree: TreeNode, bounds: Box, fx = 0, fy = 1) {
  const out = new Map<number, Box>();
  const walk = (n: TreeNode, b: Box) => {
    out.set(n.id, b);
    if (n.kind === "leaf") return;
    if (n.feature === fx) {
      walk(n.left, { ...b, x1: Math.min(b.x1, n.threshold) });
      walk(n.right, { ...b, x0: Math.max(b.x0, n.threshold) });
    } else if (n.feature === fy) {
      walk(n.left, { ...b, y1: Math.min(b.y1, n.threshold) });
      walk(n.right, { ...b, y0: Math.max(b.y0, n.threshold) });
    } else {
      walk(n.left, b);
      walk(n.right, b);
    }
  };
  walk(tree, bounds);
  return out;
}

/** Layout for drawing a tree top-down: x in [0, 1] by in-order leaf position, y = depth. */
export function layoutTree(tree: TreeNode) {
  const leaves = leavesOf(tree);
  const pos = new Map<number, { x: number; depth: number }>();
  let k = 0;
  const walk = (n: TreeNode): number => {
    if (n.kind === "leaf") {
      const x = leaves.length === 1 ? 0.5 : k++ / (leaves.length - 1);
      pos.set(n.id, { x, depth: n.depth });
      return x;
    }
    const x = (walk(n.left) + walk(n.right)) / 2;
    pos.set(n.id, { x, depth: n.depth });
    return x;
  };
  walk(tree);
  return { pos, leaves: leaves.length, depth: depthOf(tree) };
}

/* ───────────── forests ───────────── */

export function growForest(
  X: number[][],
  y: number[],
  opts: { nClasses: number; nTrees: number; maxDepth?: number; minLeaf?: number; nFeatures?: number; rand: () => number },
) {
  const { nTrees, rand, nFeatures = X[0].length } = opts;
  const d = X[0].length;
  const trees: { tree: TreeNode; sample: number[] }[] = [];
  for (let t = 0; t < nTrees; t++) {
    const sample = y.map(() => Math.floor(rand() * y.length));
    const features = () => {
      const all = Array.from({ length: d }, (_, i) => i);
      for (let i = d - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [all[i], all[j]] = [all[j], all[i]];
      }
      return all.slice(0, nFeatures).sort((a, b) => a - b);
    };
    const tree = growTree(
      sample.map((i) => X[i]),
      sample.map((i) => y[i]),
      { nClasses: opts.nClasses, maxDepth: opts.maxDepth, minLeaf: opts.minLeaf, features },
    );
    trees.push({ tree, sample });
  }
  return trees;
}

export function forestVotes(trees: TreeNode[], x: number[], nClasses: number) {
  const v = new Array(nClasses).fill(0);
  for (const t of trees) v[predictTree(t, x)]++;
  return v;
}
