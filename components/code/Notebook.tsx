"use client";

import { useEffect, useRef, useState } from "react";
import { PythonProvider, usePython, useWarmPython, type RunResult } from "./python";
import { CodeEditor, CodeShell, IconButton, Output, RunButton } from "./CodeCell";
import { useHydrated } from "@/lib/progress";

/**
 * A small in-browser notebook. Cells share one namespace, like Jupyter.
 * Saved to localStorage so you can come back to it.
 */

type Cell = { id: string; code: string };

const STARTER: Cell[] = [
  {
    id: "c1",
    code: `# This is real Python, running in your browser.\n# Shift+Enter runs a cell. Variables carry over between cells.\nimport numpy as np\n\nx = np.linspace(-3, 3, 7)\nx`,
  },
  {
    id: "c2",
    code: `# A tiny "model": y = w * x + b\nw, b = 2.0, -1.0\ny = w * x + b\nprint("inputs: ", x)\nprint("outputs:", y)`,
  },
  {
    id: "c3",
    code: `import matplotlib.pyplot as plt\n\nxs = np.linspace(-3, 3, 200)\nplt.plot(xs, 1 / (1 + np.exp(-xs)), label="sigmoid")\nplt.plot(xs, np.maximum(0, xs), label="ReLU")\nplt.legend()\nplt.title("Two activation functions")\nplt.show()`,
  },
];

const KEY = "learnai:notebook:v1";
let uid = 100;

function NotebookCell({
  cell,
  index,
  onChange,
  onDelete,
  registerRun,
}: {
  cell: Cell;
  index: number;
  onChange: (code: string) => void;
  onDelete: () => void;
  registerRun: (fn: () => Promise<RunResult>) => void;
}) {
  const py = usePython();
  const [result, setResult] = useState<RunResult | null>(null);
  const [live, setLive] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const code = useRef(cell.code);
  code.current = cell.code;

  const run = async () => {
    setRunning(true);
    setLive(null);
    const r = await py.run(code.current, (t) => setLive(t));
    setLive(null);
    setResult(r);
    setRunning(false);
    return r;
  };
  registerRun(run);

  return (
    <div className="relative">
      <span className="absolute top-3 -left-12 hidden font-mono text-xs text-ink-3 lg:block">[{index + 1}]</span>
      <CodeShell
        status={running ? "running" : py.status}
        note={py.note}
        actions={
          <>
            <IconButton onClick={onDelete} title="Delete cell">
              <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={1.6}>
                <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 8.5h5.6l.7-8.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </IconButton>
            <RunButton onClick={run} running={running} />
          </>
        }
        footer={<Output result={result} live={live} />}
      >
        <CodeEditor code={cell.code} onChange={onChange} onRun={run} />
      </CodeShell>
    </div>
  );
}

function NotebookInner() {
  useWarmPython();
  const py = usePython();
  const hydrated = useHydrated();
  const [cells, setCells] = useState<Cell[]>(STARTER);
  const runners = useRef(new Map<string, () => Promise<RunResult>>());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) setCells(JSON.parse(saved));
    } catch {
      /* ignore */
    }
  }, [hydrated]);

  const save = (next: Cell[]) => {
    setCells(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const runAll = async () => {
    setBusy(true);
    for (const c of cells) {
      const r = await runners.current.get(c.id)?.();
      if (r?.error) break;
    }
    setBusy(false);
  };

  return (
    <div>
      <div className="sticky top-16 z-30 -mx-2 mb-6 flex flex-wrap items-center gap-2 bg-bg/85 px-2 py-3 backdrop-blur">
        <button
          onClick={runAll}
          disabled={busy}
          className="flex h-9 items-center gap-2 rounded-full bg-signal px-4 text-[13px] font-semibold text-signal-ink transition hover:brightness-110 disabled:opacity-60"
        >
          ▶ Run all
        </button>
        <button
          onClick={() => py.reset()}
          className="h-9 rounded-full border border-line-strong px-4 text-[13px] font-medium text-ink-2 transition hover:border-ink-3 hover:text-ink"
          title="Forget all variables"
        >
          Restart Python
        </button>
        <button
          onClick={() => save(STARTER)}
          className="h-9 rounded-full px-3 text-[13px] text-ink-3 transition hover:text-ink"
        >
          Reset notebook
        </button>
        <span className="ml-auto text-xs text-ink-3">
          numpy &amp; matplotlib available · <span className="kbd">Shift</span> + <span className="kbd">Enter</span> to run
        </span>
      </div>

      <div className="space-y-2">
        {cells.map((c, i) => (
          <div key={c.id}>
            <NotebookCell
              cell={c}
              index={i}
              onChange={(code) => save(cells.map((x) => (x.id === c.id ? { ...x, code } : x)))}
              onDelete={() => save(cells.filter((x) => x.id !== c.id))}
              registerRun={(fn) => runners.current.set(c.id, fn)}
            />
          </div>
        ))}
      </div>

      <button
        onClick={() => save([...cells, { id: `c${Date.now()}${uid++}`, code: "" }])}
        className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong text-sm text-ink-3 transition hover:border-ink-3 hover:text-ink"
      >
        + Add cell
      </button>
    </div>
  );
}

export function Notebook() {
  return (
    <PythonProvider namespace="playground">
      <NotebookInner />
    </PythonProvider>
  );
}
