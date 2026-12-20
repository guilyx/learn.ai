/**
 * The learn.ai curriculum.
 *
 * This file is the single source of truth for what exists, in what order,
 * and who it's for. Lesson bodies live in content/chapters/<chapter>/<lesson>.mdx.
 * Every chapter ends with a project (slug: "project").
 */

import { LEVEL_COLOR } from "@/lib/palette";

export type Level = "explorer" | "builder" | "researcher";

export const LEVEL_ORDER: Level[] = ["explorer", "builder", "researcher"];

export const LEVELS: Record<
  Level,
  { label: string; tagline: string; blurb: string; lens: string; start: string; color: string }
> = {
  explorer: {
    label: "Explorer",
    tagline: "New to AI",
    blurb: "You've heard the buzz and want to actually get it. No maths or code needed to start.",
    lens: "Intuition first. Analogies open, heavy maths tucked away.",
    start: "learning-from-examples",
    color: LEVEL_COLOR.explorer,
  },
  builder: {
    label: "Builder",
    tagline: "I've used it",
    blurb: "You've used ChatGPT or a library. You want to know what's going on inside.",
    lens: "Mechanics first. Code and how-it-works sections open.",
    start: "gradient-descent",
    color: LEVEL_COLOR.builder,
  },
  researcher: {
    label: "Researcher",
    tagline: "I know a lot",
    blurb: "You know the words. You want the maths, the edge cases and to build it from scratch.",
    lens: "Everything open, including derivations and deep dives.",
    start: "neural-networks",
    color: LEVEL_COLOR.researcher,
  },
};

export type LessonKind = "lesson" | "project";

export interface LessonMeta {
  slug: string;
  title: string;
  summary: string;
  minutes: number;
  kind: LessonKind;
}

export interface ChapterMeta {
  slug: string;
  number: number;
  act: 1 | 2 | 3;
  title: string;
  tagline: string;
  summary: string;
  concepts: string[];
  /** Shown to Builders/Researchers so they can skip with a clear conscience. */
  skipIf: string;
  lessons: LessonMeta[];
}

export const ACTS: Record<1 | 2 | 3, { title: string; summary: string }> = {
  1: { title: "How machines learn", summary: "Data, models, loss and the downhill walk that ties them together." },
  2: { title: "Neural networks", summary: "Stack simple units, assign blame backwards, teach them to see." },
  3: { title: "Language & modern AI", summary: "Words as geometry, attention, and the models that talk back." },
};

const L = (slug: string, title: string, summary: string, minutes: number): LessonMeta => ({
  slug,
  title,
  summary,
  minutes,
  kind: "lesson",
});
const P = (title: string, summary: string, minutes: number): LessonMeta => ({
  slug: "project",
  title,
  summary,
  minutes,
  kind: "project",
});

export const CHAPTERS: ChapterMeta[] = [
  {
    slug: "learning-from-examples",
    number: 1,
    act: 1,
    title: "Learning from examples",
    tagline: "What it actually means for a machine to learn.",
    summary:
      "Instead of writing rules, we show a machine examples and let it find the pattern. You'll see data as points in space and build your first model.",
    concepts: ["Rules vs. examples", "Features", "Nearest neighbours", "Generalisation"],
    skipIf: "you can explain features, labels and why a test set exists.",
    lessons: [
      L("rules-vs-examples", "Rules vs. examples", "Why we stopped writing rules for hard problems.", 6),
      L("data-as-points", "Data is points in space", "Every example becomes a dot. Patterns become shapes.", 7),
      L("nearest-neighbors", "Your first model", "Classify something by looking at its closest neighbours.", 8),
      L("memorize-or-learn", "Memorising vs. learning", "The difference between a good model and a parrot.", 7),
      P("Project: The fruit sorter", "Write k-nearest-neighbours from scratch and measure it honestly.", 20),
    ],
  },
  {
    slug: "models-and-loss",
    number: 2,
    act: 1,
    title: "Models & loss",
    tagline: "A model is a function with knobs. Loss says how wrong it is.",
    summary:
      "Fit a line by hand, then learn to put a single number on how wrong it is. That number is what every model in this course is trying to shrink.",
    concepts: ["Parameters", "Linear models", "Residuals", "Mean squared error"],
    skipIf: "you know what parameters, residuals and MSE are.",
    lessons: [
      L("functions-with-knobs", "Functions with knobs", "Models are just functions whose behaviour you can tune.", 6),
      L("fit-a-line", "Fit a line by hand", "Drag a line through data and feel what 'fit' means.", 7),
      L("measuring-wrongness", "Measuring wrongness", "Turn 'that looks off' into a number: the loss.", 8),
      P("Project: Price predictor", "Predict apartment prices with a line you choose by searching.", 20),
    ],
  },
  {
    slug: "gradient-descent",
    number: 3,
    act: 1,
    title: "Gradient descent",
    tagline: "Learning is walking downhill.",
    summary:
      "Picture every possible model as a landscape and the loss as height. Learning is finding the valley, one careful step at a time.",
    concepts: ["Loss landscape", "Derivatives", "Learning rate", "Gradients"],
    skipIf: "you can implement gradient descent and explain the learning rate trade-off.",
    lessons: [
      L("loss-landscape", "The loss landscape", "Every knob setting has a height. We want the lowest spot.", 7),
      L("follow-the-slope", "Follow the slope", "The slope tells you which way is down.", 8),
      L("learning-rate", "The learning rate", "Too timid, too wild, or just right.", 7),
      L("many-knobs", "Many knobs at once", "Gradients: slopes for every knob at the same time.", 8),
      P("Project: Teach a line to fit itself", "Implement gradient descent and watch the loss fall.", 25),
    ],
  },
  {
    slug: "classification",
    number: 4,
    act: 1,
    title: "Classification",
    tagline: "Turning numbers into decisions.",
    summary:
      "Yes or no, spam or not, cat or dog. Squash scores into probabilities, draw boundaries, and learn why accuracy alone can lie.",
    concepts: ["Sigmoid", "Logistic regression", "Decision boundaries", "Precision & recall"],
    skipIf: "you know logistic regression, cross-entropy and precision vs. recall.",
    lessons: [
      L("squash-to-probability", "Squashing to a probability", "The sigmoid turns any score into a 0–1 confidence.", 7),
      L("decision-boundaries", "Decision boundaries", "Where the model changes its mind.", 8),
      L("judging-a-classifier", "Judging a classifier", "Accuracy, precision, recall and the threshold.", 8),
      P("Project: Spam filter", "Train logistic regression to sort messages.", 25),
    ],
  },
  {
    slug: "neural-networks",
    number: 5,
    act: 2,
    title: "Neural networks",
    tagline: "Stacking simple units into something powerful.",
    summary:
      "One neuron draws a straight line. Stack them with a bend in between and they can draw almost anything. Watch one learn live.",
    concepts: ["Neurons", "Activation functions", "Hidden layers", "Training loop"],
    skipIf: "you can write a 2-layer MLP forward pass and know why ReLU exists.",
    lessons: [
      L("the-neuron", "The artificial neuron", "Weigh the inputs, add them up, decide.", 7),
      L("activation-functions", "Why we need bends", "Without non-linearity, a deep network is just a line.", 7),
      L("layers-bend-space", "Layers bend space", "Hidden layers fold the data until a line can split it.", 8),
      L("training-a-network", "Watch a network learn", "A live network, trained in your browser.", 8),
      P("Project: Untangle the spiral", "Build and train a small network with NumPy.", 30),
    ],
  },
  {
    slug: "backpropagation",
    number: 6,
    act: 2,
    title: "Backpropagation",
    tagline: "How a network figures out who to blame.",
    summary:
      "A network has thousands of knobs. Backprop finds the slope for all of them in one backward sweep, using nothing more than the chain rule.",
    concepts: ["Computational graphs", "Chain rule", "Backward pass", "Autograd"],
    skipIf: "you've implemented backprop or an autograd engine before.",
    lessons: [
      L("computational-graphs", "Computation as a graph", "Break any formula into tiny steps.", 7),
      L("chain-rule", "The chain rule, visually", "How a nudge here becomes a change there.", 8),
      L("backward-pass", "The backward pass", "Send the blame backwards through the graph.", 8),
      P("Project: A tiny autograd engine", "Build a Value class that computes its own gradients.", 30),
    ],
  },
  {
    slug: "vision",
    number: 7,
    act: 2,
    title: "Seeing with convolutions",
    tagline: "How machines learn to see.",
    summary:
      "Images are just grids of numbers. Slide small filters over them to find edges, then stack filters to find shapes, then objects.",
    concepts: ["Pixels", "Kernels", "Convolution", "Feature maps", "Pooling"],
    skipIf: "you can explain a convolution, stride and pooling.",
    lessons: [
      L("images-are-numbers", "Images are grids of numbers", "Zoom in until a picture becomes a spreadsheet.", 6),
      L("convolution", "Sliding filters", "A tiny window that lights up on patterns.", 8),
      L("feature-hierarchies", "From edges to objects", "Stack filters to see more and more.", 7),
      P("Project: Build an edge detector", "Write 2D convolution in NumPy and apply real kernels.", 25),
    ],
  },
  {
    slug: "embeddings",
    number: 8,
    act: 3,
    title: "Words as vectors",
    tagline: "Turning language into geometry.",
    summary:
      "Computers need numbers. Chop text into tokens, give each one a position in space, and similar meanings end up close together.",
    concepts: ["Tokenisation", "Embeddings", "Cosine similarity", "Vector arithmetic"],
    skipIf: "you know how tokenisers and embeddings work and what cosine similarity measures.",
    lessons: [
      L("tokens", "Text becomes tokens", "How text is chopped into pieces a model can count.", 7),
      L("embeddings", "Meaning as position", "Each token gets coordinates. Neighbours share meaning.", 8),
      L("similarity", "Measuring similarity", "Angles between arrows say how alike two things are.", 7),
      P("Project: Semantic search", "Find documents by meaning, not keywords.", 25),
    ],
  },
  {
    slug: "attention",
    number: 9,
    act: 3,
    title: "Attention & transformers",
    tagline: "Letting words look at each other.",
    summary:
      "The same word means different things in different sentences. Attention lets every word gather context from every other word.",
    concepts: ["Context", "Queries, keys, values", "Softmax", "Transformer block"],
    skipIf: "you can implement scaled dot-product attention.",
    lessons: [
      L("context-matters", "Context changes meaning", "Why 'bank' needs to look at its neighbours.", 7),
      L("queries-keys-values", "Queries, keys and values", "The three roles every token plays.", 9),
      L("transformer-block", "The transformer block", "Attention, plus a few tricks, stacked high.", 8),
      P("Project: Attention from scratch", "Implement self-attention in NumPy and inspect it.", 30),
    ],
  },
  {
    slug: "language-models",
    number: 10,
    act: 3,
    title: "Large language models",
    tagline: "Predicting the next word, at scale.",
    summary:
      "Everything comes together. A transformer trained to guess the next token, then shaped into an assistant, then given tools and memory.",
    concepts: ["Next-token prediction", "Sampling", "Pre-training & fine-tuning", "RAG & agents"],
    skipIf: "you know how LLMs are trained, how sampling works and what RAG is.",
    lessons: [
      L("next-token", "Predict the next token", "The one simple game behind every chatbot.", 7),
      L("sampling", "Temperature & sampling", "Turning probabilities into actual words.", 7),
      L("training-llms", "How LLMs are trained", "Pre-training, fine-tuning and feedback.", 8),
      L("rag-and-agents", "Retrieval & agents", "Giving a model a library and a toolbox.", 8),
      P("Project: Build a mini RAG", "Retrieve, assemble a prompt and answer with sources.", 30),
    ],
  },
];

/* ───────────────────────── helpers ───────────────────────── */

export const lessonId = (chapter: string, lesson: string) => `${chapter}/${lesson}`;

export function getChapter(slug: string) {
  return CHAPTERS.find((c) => c.slug === slug);
}

export function getLesson(chapterSlug: string, lessonSlug: string) {
  const chapter = getChapter(chapterSlug);
  const lesson = chapter?.lessons.find((l) => l.slug === lessonSlug);
  if (!chapter || !lesson) return undefined;
  return { chapter, lesson, index: chapter.lessons.indexOf(lesson) };
}

/** Flat, ordered list of every lesson in the course. */
export const ALL_LESSONS = CHAPTERS.flatMap((chapter) =>
  chapter.lessons.map((lesson) => ({ chapter, lesson, id: lessonId(chapter.slug, lesson.slug) })),
);

export function neighbours(chapterSlug: string, lessonSlug: string) {
  const id = lessonId(chapterSlug, lessonSlug);
  const i = ALL_LESSONS.findIndex((l) => l.id === id);
  return { prev: i > 0 ? ALL_LESSONS[i - 1] : undefined, next: ALL_LESSONS[i + 1] };
}

export const TOTAL_MINUTES = ALL_LESSONS.reduce((s, l) => s + l.lesson.minutes, 0);
