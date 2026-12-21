import type { Outcome } from "@/components/showcase/types";

/**
 * Numbers from the project's solution on its 120 × 80 sunset with k = 6
 * (and the same from paletteKMeans in ./kmeans.ts): 886 distinct colours in,
 * 6 out, mean absolute error 8.4 per channel on the 0–255 scale.
 */
export const OUTCOME: Outcome = {
  build: "A colour palette extractor",
  result: "Boils a sunset's 886 different colours down to a 6-colour palette, with each red, green or blue value off by about 8 out of 255 on average.",
  uses: ["Picking a colour scheme from a photo", "Shrinking images to a few colours (GIF, pixel art)", "Grouping customers or documents with no labels"],
};
