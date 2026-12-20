# learn.ai

A minimal, visual, hands-on course in AI. Learners go from "what is a model?" to transformers and LLMs through short step-by-step lessons, interactive visuals, quick checks, real Python in the browser, and a project at the end of every chapter.

Lessons adapt to three levels: **Explorer** (new to AI), **Builder** (has used it) and **Researcher** (knows a lot). It's one lesson with collapsible depth: analogies, under-the-hood mechanics and maths deep dives open by default for the matching level.

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript, hosted on Vercel
- Tailwind CSS 4, Geist + Instrument Serif
- MDX lessons compiled at build time (`@mdx-js/mdx`, KaTeX, Shiki)
- `motion` for animation, hand-built SVG/canvas visuals
- Pyodide (Python 3.14 + NumPy + Matplotlib) in a Web Worker for code cells and exercises

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

```bash
npm run typecheck        # TypeScript
npm run check:content    # compile, render and run the Python of every lesson
npm run build            # production build (all lesson pages are static)
```

`check:content` runs each lesson's Python with your local `python3` and needs `numpy` and `matplotlib` installed. Add `-- --no-python` to skip that part.

## Where things live

```
content/curriculum.ts            chapters, lessons, levels (source of truth)
content/chapters/<chapter>/*.mdx lesson bodies; `---` separates steps
components/lesson/               step player, gates, completion screen
components/mdx/                  lesson building blocks (quiz, lenses, project…)
components/code/                 Python runtime, code cells, notebook
components/viz/kit/              shared parts for interactive visuals
components/viz/<chapter>/        each chapter's visuals
lib/mdx/                         MDX pipeline (remark-lesson turns fences into steps/cells)
lib/progress.ts                  learner progress (localStorage for now)
public/py-worker.js              Pyodide worker
```

## Writing content

Read [docs/CONTENT_GUIDE.md](docs/CONTENT_GUIDE.md). Chapter 1 is the reference implementation.

## What's next

Accounts (email + passkeys + QR sign-in), a Postgres database, email and an admin dashboard are planned in [docs/ROADMAP.md](docs/ROADMAP.md).
