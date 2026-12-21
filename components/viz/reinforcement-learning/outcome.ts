import type { Outcome } from "@/components/showcase/types";

// Numbers from the project's solution: train(200) with seed 0 (see trained.ts). First run: 800 moves.
// Greedy route after 200 runs: 17 moves, the shortest safe route.
export const OUTCOME: Outcome = {
  build: "A maze-escaping agent",
  result: "Its first try takes 800 moves. After 200 practice runs it walks straight out in 17, the shortest route.",
  uses: ["Game-playing agents", "Robots learning to move by trial and error", "Testing website changes with bandits"],
};
