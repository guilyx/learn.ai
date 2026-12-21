/**
 * The trained result of the autograd project (chapter 8): the 2-4-1 tanh network from
 * milestone 6, trained on XOR for 150 steps at learning rate 0.05.
 *
 * INIT is MLP(2, [4, 1], seed=1) exported from the project's own Python. The steps are
 * replayed here with the same maths as the learner's Value engine (sum of squared errors,
 * zero the grads, backward, step), so every weight, gradient and loss below matches the
 * notebook. PY_LOSS is the loss the Python printed at each step, kept to check the replay.
 */

export const XOR_X: [number, number][] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];
export const XOR_Y = [-1, 1, 1, -1];
export const LR = 0.05;
export const STEPS = 150;

export type Params = {
  /** Four hidden neurons: [w for x1, w for x2, bias]. */
  hidden: number[][];
  /** The output neuron: four weights (one per hidden neuron), then its bias. */
  out: number[];
};

/** MLP(2, [4, 1], seed=1) before training, straight from the project's Python. */
export const INIT: Params = {
  hidden: [
  [-0.7312715117751976, 0.6948674738744653, 0.0],
  [0.5275492379532281, -0.4898619485211566, 0.0],
  [-0.009129825816118098, -0.10101787042252375, 0.0],
  [0.3031859454455259, 0.5774467022710263, 0.0],
  ],
  out: [-0.8122808264515302, -0.9433050469559874, 0.6715302078397394, -0.13446586418989326, 0.0],
};

/** The loss the project prints at each of its 150 steps (before that step's update). */
export const PY_LOSS = [4.0781, 3.53974, 3.20721, 2.89498, 2.59892, 2.32111, 2.06459, 1.83187, 1.62413, 1.44112, 1.28146, 1.14307, 1.02354, 0.920412, 0.831378, 0.754356, 0.687524, 0.629323, 0.578435, 0.533751, 0.494344, 0.459442, 0.428397, 0.40067, 0.375806, 0.353425, 0.333206, 0.314875, 0.2982, 0.282986, 0.269061, 0.25628, 0.244519, 0.233667, 0.22363, 0.214325, 0.20568, 0.197632, 0.190124, 0.183106, 0.176536, 0.170374, 0.164585, 0.159138, 0.154005, 0.149161, 0.144583, 0.140252, 0.136149, 0.132257, 0.128561, 0.125048, 0.121704, 0.118519, 0.115481, 0.112582, 0.109812, 0.107163, 0.104628, 0.1022, 0.0998731, 0.0976406, 0.0954975, 0.0934386, 0.0914593, 0.0895552, 0.0877224, 0.085957, 0.0842556, 0.0826148, 0.0810316, 0.0795031, 0.0780266, 0.0765997, 0.0752199, 0.0738851, 0.0725931, 0.0713421, 0.0701301, 0.0689554, 0.0678165, 0.0667116, 0.0656395, 0.0645987, 0.0635878, 0.0626058, 0.0616513, 0.0607233, 0.0598208, 0.0589426, 0.058088, 0.057256, 0.0564457, 0.0556564, 0.0548872, 0.0541374, 0.0534063, 0.0526933, 0.0519976, 0.0513188, 0.0506562, 0.0500092, 0.0493774, 0.0487601, 0.0481571, 0.0475676, 0.0469914, 0.046428, 0.045877, 0.045338, 0.0448106, 0.0442944, 0.0437892, 0.0432945, 0.0428101, 0.0423357, 0.0418709, 0.0414155, 0.0409692, 0.0405318, 0.0401029, 0.0396824, 0.03927, 0.0388654, 0.0384686, 0.0380792, 0.0376971, 0.037322, 0.0369538, 0.0365923, 0.0362373, 0.0358886, 0.0355462, 0.0352097, 0.0348791, 0.0345543, 0.034235, 0.0339212, 0.0336127, 0.0333093, 0.033011, 0.0327177, 0.0324291, 0.0321452, 0.031866, 0.0315912, 0.0313208, 0.0310546, 0.0307927, 0.0305348];

/** Forward pass: hidden activations and the output, for one input. */
export function forward(p: Params, x: readonly number[]) {
  const h = p.hidden.map(([w1, w2, b]) => Math.tanh(b + w1 * x[0] + w2 * x[1]));
  const o = Math.tanh(p.out[4] + p.out[0] * h[0] + p.out[1] * h[1] + p.out[2] * h[2] + p.out[3] * h[3]);
  return { h, o };
}

/** Loss and every gradient for the four XOR examples: what loss.backward() fills in. */
export function lossAndGrads(p: Params) {
  const g: Params = { hidden: p.hidden.map(() => [0, 0, 0]), out: [0, 0, 0, 0, 0] };
  let loss = 0;
  XOR_X.forEach((x, n) => {
    const { h, o } = forward(p, x);
    const e = o - XOR_Y[n];
    loss += e * e;
    const dPre = 2 * e * (1 - o * o); // through (·)² and tanh
    for (let j = 0; j < 4; j++) {
      g.out[j] += dPre * h[j];
      const dH = dPre * p.out[j] * (1 - h[j] * h[j]); // multiply swaps, then tanh
      g.hidden[j][0] += dH * x[0];
      g.hidden[j][1] += dH * x[1];
      g.hidden[j][2] += dH;
    }
    g.out[4] += dPre;
  });
  return { loss, grads: g };
}

export type Snapshot = { params: Params; grads: Params; loss: number };

/** Replay the project's training: snapshot k holds the weights after k steps, their gradients and loss. */
export function train(): Snapshot[] {
  const out: Snapshot[] = [];
  let p: Params = { hidden: INIT.hidden.map((r) => [...r]), out: [...INIT.out] };
  for (let k = 0; k <= STEPS; k++) {
    const { loss, grads } = lossAndGrads(p);
    out.push({ params: p, grads, loss });
    p = {
      hidden: p.hidden.map((r, j) => r.map((v, i) => v - LR * grads.hidden[j][i])),
      out: p.out.map((v, i) => v - LR * grads.out[i]),
    };
  }
  return out;
}
