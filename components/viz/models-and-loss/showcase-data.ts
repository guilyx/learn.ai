/**
 * The price predictor from the chapter 2 project (content/chapters/models-and-loss/project.mdx).
 * Its grid search tries 61 × 101 = 6,161 lines and keeps w = 3.0, b = 40 (MSE 297.08).
 * Typical miss on the twelve flats: RMSE = √297.08 ≈ £17.2k (8 of the 12 are within it).
 */

export const FIT = { w: 3, b: 40 };
export const LINES_TRIED = 6161;
export const MSE = 297.0833;
export const RMSE = Math.sqrt(MSE);
/** The flats the line was fitted on run from 30 to 115 m². Beyond that it's extrapolating. */
export const DATA_RANGE = [30, 115] as const;
