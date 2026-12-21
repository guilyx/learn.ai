# Writing lessons for learn.ai

This is the contract for lesson content. Chapter 1 (`content/chapters/learning-from-examples/`) is the reference: when in doubt, copy what it does.

## The shape of a chapter

Every chapter follows four beats:

1. **Concept** – one idea at a time, in plain words.
2. **Explore** – an interactive visual the learner drags, slides or toggles until it clicks.
3. **Practice** – quick checks (`<Quiz>`, `<Predict>`) and small Python exercises.
4. **Build** – the chapter ends with a project (`project.mdx`) made of milestones with tested exercises.

Lessons are listed in `content/curriculum.ts`. Each lesson is one file: `content/chapters/<chapter-slug>/<lesson-slug>.mdx`. Don't rename slugs.

## The shape of a lesson

A lesson is a series of **steps**, shown one screen at a time. Separate steps with `---` on its own line, with a blank line above and below.

- 5–8 steps per lesson. A step should fit on about one phone screen, plus a visual.
- Each step starts with `## Heading`. Put exactly one word or short phrase in `*italics*`: it renders as a magenta serif accent. Example: `## Why rules *break*`.
- Every lesson has at least one interactive visual, at least one `<Quiz>` or `<Predict>`, and ends with a `<Recap>`.
- Most lessons from chapter 2 onward should include at least one runnable Python cell.
- Last line of a lesson: one sentence pointing at what's next.

## Three levels, one lesson

Learners pick a level: **Explorer** (new to AI), **Builder** (has used it), **Researcher** (knows a lot). We don't write three lessons. The main text is written so an Explorer can follow it, and depth lives in three collapsible "lenses":

| Component | Who sees it open | Use it for |
| --- | --- | --- |
| `<Analogy title="…">` | Explorer | An everyday comparison. |
| `<UnderTheHood title="…">` | Builder, Researcher | How it actually works: code, procedure, real numbers. |
| `<DeepDive title="…">` | Researcher | Maths, derivations, edge cases, history, links to papers. |

Everyone can open any lens. Aim for at least one `<UnderTheHood>` and one `<DeepDive>` per lesson. The main text must make sense without opening any of them.

## Writing style

Write like a good teacher talking to one person. Plain, concrete, short.

- Short sentences. Second person ("you"). Active voice.
- Concrete before abstract: show the example, then name the idea.
- Introduce one new term at a time and define it the first time, in bold.
- No filler or hype. Don't write "Let's dive in", "In this lesson we will…", "It's important to note", "delve", "crucial", "game-changer", "revolutionary", "unlock", "harness", "journey" (in prose), "simply", "just" (when it hides difficulty), "obviously".
- Don't stack em-dashes. Prefer full stops.
- British spelling (neighbour, recognise, generalisation, colour), to match the rest of the course.
- Numbers you state must be true. If you say "about 87%", run the code and check.
- No emojis in prose, except inside visuals where they carry meaning (🍎/🍋).
- Be accurate. If something is a simplification, say so in one clause, and put the precise version in a `<DeepDive>`.

## MDX components

Everything below is available in any lesson without importing.

### Explanation

```mdx
<KeyIdea>The one sentence to remember. *Italic* text becomes the magenta accent.</KeyIdea>

<Callout kind="tip">…</Callout>   kind: note | tip | warn | try   (optional title="…")

<Analogy title="…">…</Analogy>
<UnderTheHood title="…">…</UnderTheHood>
<DeepDive title="…">…</DeepDive>

<Reveal label="Show the answer">Hidden until tapped.</Reveal>
<Term def="A short definition shown on tap.">word</Term>
<Recap>

- bullet
- bullet

</Recap>
```

Markdown works inside components as long as there is a blank line after the opening tag and before the closing tag.

### Practice (these block "Continue" until done)

```mdx
<Quiz
  question="Plain-string question. `code` in backticks works."
  options={["A", "B", "C"]}
  answer={1}
  feedback={["Why A is wrong", null, "Why C is wrong"]}
  explain="Shown once answered."
/>

<Predict
  question="Guess before you see it: what's the accuracy with k = 1 on the training data?"
  min={0} max={100} step={1} unit="%"
  answer={100}
  explain="Every training point is its own nearest neighbour."
/>
```

Quizzes reveal the answer after two wrong picks, so nobody gets stuck. Use `feedback` to explain each wrong option: wrong answers are where learning happens.

### Maths

Inline `$x^2$` and display `$$ … $$` (KaTeX). Keep maths out of the main text for Explorer-level ideas; put it in `<UnderTheHood>` or `<DeepDive>`. Where a formula is central (e.g. MSE), show it in the main text **and** say it in words.

### Python

Python runs in the browser (Pyodide: Python 3.14, `numpy` and `matplotlib` available, no network, no files, no `input()`). All cells in one lesson share variables, like a notebook.

````mdx
```python run title="Optional title"
print("a runnable, editable example")
```

```python run autorun
# runs by itself when the step opens. Good for plots.
```

```python setup
# hidden. Runs once before any cell in the lesson. Put datasets and helpers here.
```

```python exercise title="mse(y, y_hat)" hint="One-line hint shown on request."
def mse(y, y_hat):
    # starter code. Leave the body as ... or a TODO.
    ...
```

```python tests
assert mse([1, 2], [1, 4]) == 2.0, "Message shown to the learner when this fails"
```

```python solution
def mse(y, y_hat):
    return sum((a - b) ** 2 for a, b in zip(y, y_hat)) / len(y)
```
````

Rules:

- `tests` and `solution` must come right after their `exercise`, in that order.
- Every exercise has tests **and** a solution. Every assert has a friendly message that says what was expected.
- Learners can reveal the solution after two failed tries; passing or revealing unlocks Continue.
- Keep cells fast (under ~2 seconds in a browser). Seed any randomness (`np.random.default_rng(0)`, `random.Random(7)`).
- Plain fenced ```` ```python ```` (no mode) is a static, highlighted block.
- matplotlib figures are captured automatically and styled to match the site. Call `plt.show()` or just leave the figure open.

### Projects

`project.mdx` uses the same format plus:

```mdx
<Brief goal="One sentence: what you'll build." time="25 min" skills={["NumPy", "Gradient descent"]}>

Two or three sentences of context: the scenario and the rules.

</Brief>

<Milestone n={1} title="Meet the data" />

<Stretch>

- optional extensions

</Stretch>
```

A project has 4–7 milestones, one per step. Most milestones contain one `exercise` with tests and a solution, sometimes followed by a `run` cell that uses it. End with a "You built …" step containing a `<Recap>` and a `<Stretch>`.

## Interactive visuals

Visuals are React components in `components/viz/<chapter-slug>/`, exported from that folder's `index.ts` (`export const viz = { MyViz }`). Anything exported there is usable by name in that chapter's MDX.

Build them from the kit in `components/viz/kit`:

- `<VizFrame title hint readouts controls caption>` wraps every visual.
- `<Slider>`, `<Segmented>`, `<VizButton>` for controls. `<Readout>` for live numbers. `<Legend>`.
- `<Axes>`, `scaleLinear`, `ticks` for plots. `useSvgDrag` for draggable SVG handles (mouse + touch). `useAnimationFrame`, `useInView`, `usePrefersReducedMotion` for animation.
- Seeded data from `lib/data.ts` (`rng`, `gaussian`, `blobs`, `circles`, `xor`, `spiral`, `moons`, `linear`). A small MLP lives in `lib/nn.ts`.
- `motion/react` is available for layout and spring animations.

Conventions:

- **Colour has meaning** across the whole course (`lib/palette.ts`, use `C.*`, never ad-hoc hex, white or black). See `docs/BRAND.md`.
  `C.a` blue = class A / inputs / data · `C.b` vermilion = class B / error / loss · `C.signal` magenta = the model, its prediction · `C.grad` ochre = gradients, direction of change · `C.violet` = hidden / internal state. Lines: `C.line` (grids), `C.lineStrong` (axes). Text: `C.ink`, `C.ink2`, `C.ink3`. Point outlines: `C.surface`. Ochre `C.grad` is for strokes and fills only; for ochre **text** use `C.gradInk` / `text-grad-ink`.
- The theme is light (paper). Don't rely on glows or white overlays; tint with `mix()` instead.
- Tiled cells (heatmaps, region shading, pixel grids): use opaque fills from `mix(colour, alpha)` in `lib/palette.ts` with `shapeRendering="crispEdges"`, not `opacity`. Overlapping translucent rects show grid seams.
- SVG with a `viewBox` about 560 wide and `className="w-full"`, so it scales to phones. Canvas only when you need thousands of cells; size it with `useWidth` and devicePixelRatio.
- Every visual must work with touch. Use `useSvgDrag` or pointer events, never mouse-only events.
- Deterministic: the same seed every time, so the text can say "the dot in the top left".
- Respect reduced motion. Pause continuous animations when off screen (`useInView`).
- Props from MDX arrive as numbers when written `prop={3}` and as strings when written `prop="3"`. Coerce with `Number()` if in doubt.
- Mark the component file `"use client"`. Don't import Node modules.
- Visuals render on the server first. Don't touch `window`/`document` during render; use effects.
- Give the `<svg>` a `role="img"` and an `aria-label`.

## Checking your work

```bash
npx tsc --noEmit
npm run check:content -- <chapter-slug>
```

`check:content` compiles each lesson, renders every step with the real components, and runs the lesson's Python (setup, run cells, then each exercise's solution followed by its tests) with local Python. A lesson isn't done until it passes.

## The project showcase: what learners will be able to build

Every chapter shows, before anyone starts, what its project leads to: a live demo of the finished project working, and one sentence with a real result. It appears on the Showcase page, the landing page, the chapter page and the project's hand-in page. Two files in `components/viz/<chapter-slug>/`:

### `outcome.ts`

```ts
import type { Outcome } from "@/components/showcase/types";

export const OUTCOME: Outcome = {
  build: "A handwriting reader",
  result: "Reads handwritten digits it has never seen: 96 out of 100 right.",
  uses: ["Postcode and cheque reading", "Scanning forms into text"],
};
```

- `build`: a noun phrase, five words at most.
- `result`: one sentence, with a **true number computed from the project's own solution** (accuracy, steps survived, error in £, …). Say it the way a person would.
- `uses`: two or three real-world uses of the same idea. Accurate and well known only; no claims about named companies unless they published it.

### `Showcase.tsx`

`export function Showcase({ compact }: { compact?: boolean })`: the finished project, working, that someone can play with. Not another lesson visual: the result. "Draw a digit and the network reads it", "watch the trained agent escape the maze", "pick a photo and get its palette".

- **JavaScript only.** No Python at runtime. Precompute what it needs (trained weights, fitted parameters, results) from the project's solution and keep it in a small data file in the same folder (`trained.ts`, under ~30 KB). Numbers it shows must match the project.
- **compact** (cards on the Showcase and landing pages): no title or paragraphs (the card has them), at most one control, readable at 320 px wide, about 16:10. It should feel alive: an animation that plays (and pauses off screen), or something that reacts to hover, drag or a tap.
- **full** (chapter page and hand-in page): may add a control or two and a one-line caption.
- Same conventions as visuals: palette `C.*`, touch works, reduced motion respected, deterministic, `role="img"` and `aria-label` on drawings, nothing touching `window` during render. Root element: a `div` with `className="w-full"`. Don't wrap it in a `VizFrame` title bar.
