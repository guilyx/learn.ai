/** Activation functions and their slopes, shared by the neural-network visuals. */

export type ActName = "step" | "sigmoid" | "tanh" | "relu" | "leaky";

export const ACTS: Record<
  ActName,
  { label: string; f: (z: number) => number; df: (z: number) => number; range: string; note: string }
> = {
  step: {
    label: "Step",
    f: (z) => (z > 0 ? 1 : 0),
    df: () => 0,
    range: "0 or 1",
    note: "The original perceptron. Flat everywhere, so its slope is 0 and gradient descent gets no hint which way to move.",
  },
  sigmoid: {
    label: "Sigmoid",
    f: (z) => 1 / (1 + Math.exp(-z)),
    df: (z) => {
      const s = 1 / (1 + Math.exp(-z));
      return s * (1 - s);
    },
    range: "0 to 1",
    note: "A smooth step. Great for a final yes/no probability. Its slope is at most 0.25 and fades to almost 0 at both ends.",
  },
  tanh: {
    label: "Tanh",
    f: (z) => Math.tanh(z),
    df: (z) => 1 - Math.tanh(z) ** 2,
    range: "−1 to 1",
    note: "A sigmoid stretched to run from −1 to 1, centred on 0. Slope up to 1, but it still flattens out for big inputs.",
  },
  relu: {
    label: "ReLU",
    f: (z) => Math.max(0, z),
    df: (z) => (z > 0 ? 1 : 0),
    range: "0 to ∞",
    note: "Zero for negatives, unchanged for positives. Cheap, and its slope is a full 1 whenever it's on. The default in most modern networks.",
  },
  leaky: {
    label: "Leaky ReLU",
    f: (z) => (z > 0 ? z : 0.1 * z),
    df: (z) => (z > 0 ? 1 : 0.1),
    range: "−∞ to ∞",
    note: "Like ReLU, but negatives leak through at a small slope (0.1 here), so a unit that's switched off can still learn.",
  },
};
