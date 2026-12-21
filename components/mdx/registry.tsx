import type { MDXComponents } from "mdx/types";
import { Step } from "@/components/lesson/Step";
import { CodeCell, CodeChallenge } from "@/components/code/CodeCell";
import { KeyIdea, Callout, Analogy, UnderTheHood, DeepDive, ForLevel, Reveal, Recap, Term } from "./blocks";
import { Quiz, Predict } from "./practice";
import { Brief, Milestone, Stretch } from "./project";

import { viz as ch01 } from "@/components/viz/learning-from-examples";
import { viz as ch02 } from "@/components/viz/models-and-loss";
import { viz as ch03 } from "@/components/viz/gradient-descent";
import { viz as ch04 } from "@/components/viz/classification";
import { viz as ch05 } from "@/components/viz/neural-networks";
import { viz as ch06 } from "@/components/viz/backpropagation";
import { viz as ch07 } from "@/components/viz/vision";
import { viz as ch08 } from "@/components/viz/embeddings";
import { viz as ch09 } from "@/components/viz/attention";
import { viz as ch10 } from "@/components/viz/language-models";
import { viz as trees } from "@/components/viz/trees";
import { viz as unsupervised } from "@/components/viz/unsupervised";
import { viz as cnn } from "@/components/viz/cnn";
import { viz as graphs } from "@/components/viz/graphs";
import { viz as rl } from "@/components/viz/reinforcement-learning";
import { viz as deepRl } from "@/components/viz/deep-rl";

/** Everything a lesson's MDX can use by name. */
export const mdxComponents = {
  Step,
  CodeCell,
  CodeChallenge,
  KeyIdea,
  Callout,
  Analogy,
  UnderTheHood,
  DeepDive,
  ForLevel,
  Reveal,
  Recap,
  Term,
  Quiz,
  Predict,
  Brief,
  Milestone,
  Stretch,
  ...ch01,
  ...ch02,
  ...ch03,
  ...ch04,
  ...ch05,
  ...ch06,
  ...ch07,
  ...ch08,
  ...ch09,
  ...ch10,
  ...trees,
  ...unsupervised,
  ...cnn,
  ...graphs,
  ...rl,
  ...deepRl,
} as unknown as MDXComponents;
