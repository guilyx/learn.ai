import type { Outcome } from "@/components/showcase/types";

export const OUTCOME: Outcome = {
  build: "A tiny autograd engine",
  result: "Works out all 17 gradients of a small network by itself and trains it to solve XOR: the loss falls from 4.08 to 0.03 in 150 steps.",
  uses: ["Training neural networks in PyTorch and JAX", "Fitting scientific simulations to data", "Risk sensitivities in finance"],
};
