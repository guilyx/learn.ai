/* learn.ai Python worker — runs Pyodide off the main thread.
 * Loaded as a module worker (new Worker(url, { type: "module" })).
 *
 * Messages in:  { id, type: "init" }
 *               { id, type: "run", namespace, setup, code }
 *               { id, type: "reset", namespace }
 * Messages out: { id, type: "status", text }
 *               { id, type: "stdout" | "stderr", text }
 *               { id, type: "done", result, figures }
 *               { id, type: "error", error }
 */

const PYODIDE_VERSION = "314.0.8";
const INDEX_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;


const PRELUDE = `
import sys, io, os, base64, warnings
os.environ["MPLBACKEND"] = "AGG"
warnings.filterwarnings("ignore", message=".*non-interactive.*")
warnings.filterwarnings("ignore", message=".*FigureCanvasAgg.*")

_learnai_styled = False

def _learnai_style():
    global _learnai_styled
    if _learnai_styled:
        return
    import matplotlib
    matplotlib.use("AGG")
    import matplotlib.pyplot as plt
    from cycler import cycler
    ink, ink2, line, bg = "#f2f2ef", "#b3b3bb", "#33333b", "#0f0f12"
    plt.rcParams.update({
        "figure.facecolor": bg, "axes.facecolor": bg, "savefig.facecolor": bg,
        "axes.edgecolor": line, "axes.labelcolor": ink2, "axes.titlecolor": ink,
        "xtick.color": ink2, "ytick.color": ink2, "text.color": ink,
        "grid.color": "#222228", "axes.grid": True, "grid.linewidth": 0.6,
        "axes.spines.top": False, "axes.spines.right": False,
        "axes.prop_cycle": cycler(color=["#7aa7ff", "#ff7e5f", "#c6f65a", "#ffc24b", "#b596ff", "#5ee6a8"]),
        "figure.figsize": (6.4, 4.0), "font.size": 11, "legend.frameon": False,
        "lines.linewidth": 2.2, "scatter.edgecolors": "none",
    })
    _learnai_styled = True

async def _learnai_run(code, ns):
    from pyodide.code import eval_code_async
    if "matplotlib" in code or "plt." in code:
        _learnai_style()
    result = await eval_code_async(code, globals=ns)
    out = None if result is None else repr(result)
    figs = []
    if "matplotlib.pyplot" in sys.modules:
        import matplotlib.pyplot as plt
        for num in plt.get_fignums():
            fig = plt.figure(num)
            buf = io.BytesIO()
            fig.savefig(buf, format="png", dpi=144, bbox_inches="tight")
            figs.append("data:image/png;base64," + base64.b64encode(buf.getvalue()).decode())
        plt.close("all")
    return [out, figs]
`;

let pyPromise = null;
const namespaces = new Map();
let currentId = null;

function post(msg) {
  self.postMessage(msg);
}

function getPy() {
  if (!pyPromise) {
    pyPromise = (async () => {
      const { loadPyodide } = await import(INDEX_URL + "pyodide.mjs");
      const py = await loadPyodide({ indexURL: INDEX_URL });
      py.setStdout({ batched: (text) => post({ id: currentId, type: "stdout", text }) });
      py.setStderr({ batched: (text) => post({ id: currentId, type: "stderr", text }) });
      await py.runPythonAsync(PRELUDE);
      return py;
    })();
  }
  return pyPromise;
}

/** Keep only the learner's frames from a Pyodide traceback. */
function cleanError(err) {
  const msg = String((err && err.message) || err);
  const lines = msg.split("\n");
  const start = lines.findIndex((l) => l.includes('File "<exec>"'));
  if (start === -1) {
    // Syntax errors and the like: drop internal frames, keep the tail.
    const tail = [];
    for (let i = lines.length - 1; i >= 0; i--) {
      if (/^\s+File "\/lib\/python|_pyodide/.test(lines[i])) break;
      tail.unshift(lines[i]);
    }
    return tail.join("\n").trim() || msg;
  }
  return ["Traceback (most recent call last):", ...lines.slice(start)].join("\n").trim();
}

async function ensureNamespace(py, namespace, setup) {
  let ns = namespaces.get(namespace);
  if (ns) return ns;
  ns = py.globals.get("dict")();
  namespaces.set(namespace, ns);
  if (setup && setup.trim()) {
    await py.loadPackagesFromImports(setup);
    await py.runPythonAsync(setup, { globals: ns });
  }
  return ns;
}

self.onmessage = async (e) => {
  const { id, type, namespace, setup, code } = e.data;
  currentId = id;
  try {
    if (type === "init") {
      post({ id, type: "status", text: "Starting Python…" });
      await getPy();
      post({ id, type: "done", result: null, figures: [] });
      return;
    }
    if (type === "reset") {
      const ns = namespaces.get(namespace);
      if (ns) ns.destroy();
      namespaces.delete(namespace);
      post({ id, type: "done", result: null, figures: [] });
      return;
    }
    if (type === "run") {
      const py = await getPy();
      const ns = await ensureNamespace(py, namespace, setup);
      await py.loadPackagesFromImports(code, {
        messageCallback: (text) => {
          if (/^Loading/.test(text)) post({ id, type: "status", text });
        },
        errorCallback: () => {},
      });
      const runner = py.globals.get("_learnai_run");
      const out = await runner(code, ns);
      runner.destroy();
      const [result, figs] = out.toJs();
      out.destroy();
      post({ id, type: "done", result: result ?? null, figures: Array.from(figs || []) });
    }
  } catch (err) {
    post({ id, type: "error", error: cleanError(err) });
  }
};
