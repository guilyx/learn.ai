/**
 * A tiny multilayer perceptron for in-browser demos (2D inputs, binary output).
 * Plain arrays, no dependencies, fast enough to train live at 60fps on ~200 points.
 */

import { rng, gaussian, type Pt } from "./data";

export type Activation = "tanh" | "relu" | "sigmoid" | "linear";

const act = {
  tanh: (z: number) => Math.tanh(z),
  relu: (z: number) => (z > 0 ? z : 0),
  sigmoid: (z: number) => 1 / (1 + Math.exp(-z)),
  linear: (z: number) => z,
};
/** derivative expressed in terms of the activation output a */
const dact = {
  tanh: (a: number) => 1 - a * a,
  relu: (a: number) => (a > 0 ? 1 : 0),
  sigmoid: (a: number) => a * (1 - a),
  linear: () => 1,
};

export const sigmoid = act.sigmoid;

export interface MLP {
  sizes: number[];
  /** W[l][j][i]: weight from unit i in layer l to unit j in layer l+1 */
  W: number[][][];
  b: number[][];
  activation: Activation;
}

export function createMLP(sizes: number[], activation: Activation = "tanh", seed = 42): MLP {
  const r = rng(seed);
  const W: number[][][] = [];
  const b: number[][] = [];
  for (let l = 0; l < sizes.length - 1; l++) {
    const fanIn = sizes[l];
    const scale = activation === "relu" ? Math.sqrt(2 / fanIn) : Math.sqrt(1 / fanIn);
    W.push(Array.from({ length: sizes[l + 1] }, () => Array.from({ length: fanIn }, () => gaussian(r) * scale)));
    b.push(Array.from({ length: sizes[l + 1] }, () => 0));
  }
  return { sizes, W, b, activation };
}

/** Forward pass. Returns activations for every layer (last = sigmoid probability). */
export function forward(net: MLP, input: number[]): number[][] {
  const acts: number[][] = [input];
  let a = input;
  const L = net.W.length;
  for (let l = 0; l < L; l++) {
    const W = net.W[l];
    const b = net.b[l];
    const f = l === L - 1 ? act.sigmoid : act[net.activation];
    const out = new Array(W.length);
    for (let j = 0; j < W.length; j++) {
      let z = b[j];
      const row = W[j];
      for (let i = 0; i < row.length; i++) z += row[i] * a[i];
      out[j] = f(z);
    }
    acts.push(out);
    a = out;
  }
  return acts;
}

export function predict(net: MLP, x: number, y: number) {
  const acts = forward(net, [x, y]);
  return acts[acts.length - 1][0];
}

/** One epoch of mini-batch SGD on binary cross-entropy. Returns mean loss. */
export function trainEpoch(net: MLP, data: Pt[], lr = 0.1, batch = 16, l2 = 0): number {
  const L = net.W.length;
  let total = 0;
  for (let start = 0; start < data.length; start += batch) {
    const end = Math.min(data.length, start + batch);
    const gW = net.W.map((Wl) => Wl.map((row) => row.map(() => 0)));
    const gb = net.b.map((bl) => bl.map(() => 0));
    for (let n = start; n < end; n++) {
      const p = data[n];
      const acts = forward(net, [p.x, p.y]);
      const out = acts[L][0];
      const y = p.label;
      total += -(y * Math.log(out + 1e-9) + (1 - y) * Math.log(1 - out + 1e-9));
      // dL/dz for sigmoid + BCE is (out - y)
      let delta = [out - y];
      for (let l = L - 1; l >= 0; l--) {
        const aPrev = acts[l];
        for (let j = 0; j < delta.length; j++) {
          gb[l][j] += delta[j];
          for (let i = 0; i < aPrev.length; i++) gW[l][j][i] += delta[j] * aPrev[i];
        }
        if (l > 0) {
          const prev = new Array(aPrev.length).fill(0);
          for (let i = 0; i < aPrev.length; i++) {
            let s = 0;
            for (let j = 0; j < delta.length; j++) s += net.W[l][j][i] * delta[j];
            prev[i] = s * dact[net.activation](aPrev[i]);
          }
          delta = prev;
        }
      }
    }
    const m = end - start;
    for (let l = 0; l < L; l++) {
      for (let j = 0; j < net.W[l].length; j++) {
        net.b[l][j] -= (lr * gb[l][j]) / m;
        for (let i = 0; i < net.W[l][j].length; i++) {
          net.W[l][j][i] -= lr * (gW[l][j][i] / m + l2 * net.W[l][j][i]);
        }
      }
    }
  }
  return total / data.length;
}

export function accuracy(net: MLP, data: Pt[]) {
  let ok = 0;
  for (const p of data) if ((predict(net, p.x, p.y) > 0.5 ? 1 : 0) === p.label) ok++;
  return ok / data.length;
}

/** Feature lift so a model can use x², y², xy, sin… (for "feature engineering" demos). */
export function liftFeatures(x: number, y: number, which: ("x" | "y" | "x2" | "y2" | "xy" | "sinx" | "siny")[]) {
  const all = { x, y, x2: x * x, y2: y * y, xy: x * y, sinx: Math.sin(Math.PI * x), siny: Math.sin(Math.PI * y) };
  return which.map((k) => all[k]);
}
