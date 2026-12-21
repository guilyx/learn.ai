import type { Outcome } from "@/components/showcase/types";
import { TEST } from "./trained";

export const OUTCOME: Outcome = {
  build: "A pole-balancing agent",
  result: `Keeps the pole up for the full ${TEST.maxSteps} steps in all ${TEST.runs} test runs, where random pushing lasts ${Math.round(TEST.randomMean)} steps on average.`,
  uses: ["Legged robots that learn to walk in simulation", "Game-playing agents, from Atari to Go", "Tuning chat assistants on human feedback"],
};
