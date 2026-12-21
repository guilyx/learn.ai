/**
 * What a chapter's project leads to, shown on the Showcase page, the landing page, the chapter
 * page and the project's hand-in page. Each chapter keeps its own in components/viz/<slug>/outcome.ts.
 */
export type Outcome = {
  /** What you build, as a short noun phrase: "A handwriting reader". */
  build: string;
  /** What it does when you're done, with a true number from the project's own solution. */
  result: string;
  /** Where the same idea is used in the real world: 2 or 3 short, accurate items. */
  uses: string[];
};
