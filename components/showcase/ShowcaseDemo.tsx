"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

type Demo = ComponentType<{ compact?: boolean }>;
const load = (f: () => Promise<{ Showcase: Demo }>) => dynamic(() => f().then((m) => m.Showcase), { ssr: false, loading: () => <DemoSkeleton /> });

/** Each chapter's live demo of its finished project, loaded only where it's shown. */
const DEMOS: Record<string, Demo> = {
  "learning-from-examples": load(() => import("@/components/viz/learning-from-examples/Showcase")),
  "models-and-loss": load(() => import("@/components/viz/models-and-loss/Showcase")),
  "gradient-descent": load(() => import("@/components/viz/gradient-descent/Showcase")),
  classification: load(() => import("@/components/viz/classification/Showcase")),
  trees: load(() => import("@/components/viz/trees/Showcase")),
  unsupervised: load(() => import("@/components/viz/unsupervised/Showcase")),
  "neural-networks": load(() => import("@/components/viz/neural-networks/Showcase")),
  backpropagation: load(() => import("@/components/viz/backpropagation/Showcase")),
  vision: load(() => import("@/components/viz/vision/Showcase")),
  cnn: load(() => import("@/components/viz/cnn/Showcase")),
  graphs: load(() => import("@/components/viz/graphs/Showcase")),
  "reinforcement-learning": load(() => import("@/components/viz/reinforcement-learning/Showcase")),
  "deep-rl": load(() => import("@/components/viz/deep-rl/Showcase")),
  embeddings: load(() => import("@/components/viz/embeddings/Showcase")),
  attention: load(() => import("@/components/viz/attention/Showcase")),
  "language-models": load(() => import("@/components/viz/language-models/Showcase")),
};

function DemoSkeleton() {
  return <div className="aspect-[16/10] w-full animate-pulse rounded-xl bg-surface-2" aria-hidden />;
}

export function ShowcaseDemo({ chapter, compact = false }: { chapter: string; compact?: boolean }) {
  const D = DEMOS[chapter];
  return D ? <D compact={compact} /> : null;
}
