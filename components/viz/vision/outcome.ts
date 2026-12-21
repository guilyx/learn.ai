import type { Outcome } from "@/components/showcase/types";

export const OUTCOME: Outcome = {
  build: "An edge detector",
  result: "Outlines every shape in a picture. With a blur first, it gives the same answer on a grainy copy in 95% of places, against 78% without.",
  uses: ["Lane and road-edge finding in driver assistance", "Document scanners finding page borders", "Measuring parts in factory inspection"],
};
