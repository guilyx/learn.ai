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

export type Act = 1 | 2 | 3 | 4 | 5;

export interface ChapterMeta {
  slug: string;
  number: number;
  act: Act;
  title: string;
  tagline: string;
  summary: string;
  concepts: string[];
  /** Shown to Builders/Researchers so they can skip with a clear conscience. */
  skipIf: string;
  lessons: LessonMeta[];
}

export interface ActMeta {
  roman: string;
  /** the field, in plain terms: what people would search for */
  field: string;
  title: string;
  summary: string;
  /** the story of the act: where you start, what you end up building */
  story: string;
  /** what you can do once you've finished the act */
  outcome: string;
}

/** Five acts, one story: from a fruit stall to a retrieval-augmented assistant. */
export const ACTS: Record<Act, ActMeta> = {
  1: {
    roman: "I",
    field: "Machine learning",
    title: "Machines that learn",
    summary: "Examples in, patterns out. The ideas under every model.",
    story:
      "You start at a fruit stall with a basket of labelled fruit and no rules. By the end of the act you've built the core of classic machine learning: models that predict prices, filter spam, grow forests of decision trees, and find groups in data that nobody labelled.",
    outcome: "Build classic machine-learning models from scratch, and test them honestly.",
  },
  2: {
    roman: "II",
    field: "Neural networks",
    title: "Brains made of maths",
    summary: "Stack simple units, then teach them by passing blame backwards.",
    story:
      "One neuron can only draw a straight line. You stack them, watch a network untangle a spiral as it trains, then build the engine that trains every modern network: backpropagation, written by you.",
    outcome: "Build, train and debug a neural network without a framework.",
  },
  3: {
    roman: "III",
    field: "CNNs & GNNs",
    title: "Grids and graphs",
    summary: "Networks shaped like their data: pixel grids and webs of connections.",
    story:
      "A photo is a grid of numbers. A friendship network is a web. You slide filters over images, train a network that reads handwriting, then pass messages along the edges of a graph to work out who belongs where.",
    outcome: "Train a CNN on images and a graph neural network on a real social network.",
  },
  4: {
    roman: "IV",
    field: "Reinforcement learning",
    title: "Machines that act",
    summary: "No answer key, only a score. Learn by trying.",
    story:
      "Nobody tells a game player the right move. They find out by playing. You build an agent that learns a maze from rewards alone, then one that teaches itself to balance a pole: the idea behind game-playing AI and part of how chat assistants are trained.",
    outcome: "Make an agent improve from rewards alone, with a table and then with a network.",
  },
  5: {
    roman: "V",
    field: "Language models",
    title: "Machines that talk",
    summary: "Words as geometry, attention, and the models that answer back.",
    story:
      "Language is the hardest data of all. You turn words into coordinates, build attention from scratch, and finish with a small system that answers questions from a library and cites its sources, the same recipe as the assistants you use.",
    outcome: "Understand, and build in miniature, the parts of a modern AI assistant.",
  },
};

/** The acts in order. */
export const ACT_ORDER: Act[] = [1, 2, 3, 4, 5];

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
    slug: "trees",
    number: 5,
    act: 1,
    title: "Decision trees & forests",
    tagline: "Twenty questions, learned from data.",
    summary:
      "A tree learns a flowchart of yes/no questions from examples. Grow many slightly different trees and let them vote, and you get one of the most widely used models in industry.",
    concepts: ["Splits", "Gini impurity", "Depth & overfitting", "Random forests"],
    skipIf: "you can explain how a tree picks a split and why a forest beats a single tree.",
    lessons: [
      L("twenty-questions", "Twenty questions", "A decision tree is a flowchart learned from examples.", 7),
      L("choosing-splits", "Choosing a good question", "Impurity: telling a useful question from a useless one.", 8),
      L("overgrown-trees", "When trees overgrow", "Depth, overfitting and knowing when to stop asking.", 7),
      L("forests", "The wisdom of forests", "Many shaky trees, one steady vote.", 8),
      P("Project: Penguin species detective", "Grow a decision tree from scratch, then a forest.", 30),
    ],
  },
  {
    slug: "unsupervised",
    number: 6,
    act: 1,
    title: "Finding structure",
    tagline: "No labels? Let the data sort itself.",
    summary:
      "Most data comes without answers. Group it with k-means, squash many dimensions into two with PCA, and find patterns that nobody labelled.",
    concepts: ["Unsupervised learning", "k-means", "Choosing k", "PCA"],
    skipIf: "you know k-means, how to choose k and what PCA's components are.",
    lessons: [
      L("no-labels", "Learning without answers", "Finding patterns when nobody says what to look for.", 6),
      L("k-means", "Clustering with k-means", "Drop some centres, move them, repeat.", 8),
      L("choosing-k", "How many groups?", "The elbow, the silhouette and your own judgement.", 7),
      L("pca", "Squashing dimensions", "PCA keeps the directions that matter most.", 8),
      P("Project: Colour palette extractor", "Use k-means to pull the main colours out of an image.", 25),
    ],
  },
  {
    slug: "neural-networks",
    number: 7,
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
    number: 8,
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
    number: 9,
    act: 3,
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
    slug: "cnn",
    number: 10,
    act: 3,
    title: "Training a CNN",
    tagline: "Filters that learn themselves.",
    summary:
      "In the last chapter you designed filters by hand. Now a network learns its own, layer by layer, and learns to read handwriting.",
    concepts: ["Learned filters", "Conv, pool, dense", "Softmax & cross-entropy", "Augmentation"],
    skipIf: "you've trained a CNN and can work out its layer shapes.",
    lessons: [
      L("learned-filters", "Filters that learn", "The same convolution, but the kernel is a parameter.", 7),
      L("building-a-cnn", "Building a CNN", "Convolution, pooling and a classifier, stacked.", 8),
      L("reading-digits", "Learning to read digits", "Softmax, cross-entropy and the training loop.", 8),
      L("what-it-sees", "What the network sees", "Its filters, its activations and its mistakes.", 7),
      P("Project: Handwriting reader", "Train a small CNN that reads handwritten digits.", 35),
    ],
  },
  {
    slug: "graphs",
    number: 11,
    act: 3,
    title: "Graph neural networks",
    tagline: "Learning from connections.",
    summary:
      "Friendships, molecules and road maps are all graphs. A graph neural network lets every node learn from its neighbours, one message at a time.",
    concepts: ["Nodes & edges", "Adjacency matrix", "Message passing", "Graph convolution"],
    skipIf: "you can write a GCN layer and explain over-smoothing.",
    lessons: [
      L("everything-is-a-graph", "Everything is a graph", "Nodes, edges and the matrix that stores them.", 7),
      L("message-passing", "Passing messages", "Each node listens to its neighbours.", 8),
      L("graph-convolution", "The graph convolution", "A learned message-passing layer: a CNN on a graph.", 8),
      L("graphs-in-the-wild", "Graphs in the wild", "Molecules, recommendations and traffic.", 7),
      P("Project: Who joins which club?", "Train a graph network to predict how a real karate club split.", 30),
    ],
  },
  {
    slug: "reinforcement-learning",
    number: 12,
    act: 4,
    title: "Learning from rewards",
    tagline: "Trial, error and a score.",
    summary:
      "No answer key, only a reward now and then. An agent tries things, keeps score and slowly learns what pays off.",
    concepts: ["Agents & environments", "Exploration", "Returns & value", "Q-learning"],
    skipIf: "you can write the Q-learning update and explain the discount factor.",
    lessons: [
      L("agents-and-rewards", "Agents and rewards", "The loop: look, act, get a score, repeat.", 7),
      L("explore-exploit", "Explore or exploit?", "Multi-armed bandits and the cost of curiosity.", 8),
      L("value-and-return", "Thinking ahead", "Returns, discounting and the value of a state.", 8),
      L("q-learning", "Q-learning", "A table of how good each move is, learned by trying.", 8),
      P("Project: Escape the maze", "Teach an agent to find the exit with Q-learning.", 30),
    ],
  },
  {
    slug: "deep-rl",
    number: 13,
    act: 4,
    title: "Deep reinforcement learning",
    tagline: "When the world is too big for a table.",
    summary:
      "Real problems have too many states for a table. Put a neural network in charge of choosing actions, and improve it directly from rewards.",
    concepts: ["Function approximation", "Policies", "Policy gradients", "Learning from human feedback"],
    skipIf: "you can derive REINFORCE and explain how RLHF uses it.",
    lessons: [
      L("too-many-states", "Too many states", "Continuous worlds, and why tables break.", 7),
      L("policy-gradients", "Learning a policy directly", "Nudge up the actions that led to good outcomes.", 9),
      L("rl-in-the-wild", "From games to chatbots", "Atari, Go and how assistants learn from feedback.", 8),
      P("Project: Balance the pole", "Train a policy that keeps a pole upright on a moving cart.", 35),
    ],
  },
  {
    slug: "embeddings",
    number: 14,
    act: 5,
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
    number: 15,
    act: 5,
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
    number: 16,
    act: 5,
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
