"use client";

import { useState, type ReactNode } from "react";
import clsx from "clsx";
import { Readout, Slider, VizFrame } from "@/components/viz/kit";
import { C, mix, withAlpha } from "@/lib/palette";

/**
 * One transformer block (GPT-style, norm before each part), drawn as three
 * token lanes. Attention boxes are linked across lanes; feed-forward boxes are
 * not. Tap any part for a one-line explanation; slide to stack more blocks.
 */

const W = 560;
const H = 640;
const LANES = [56, 206, 356];
const TOKENS = ["the", "cat", "sat"];
const NEXT = ["cat", "sat", "on"];
const FRAME = { l: 12, r: 466, t: 150, b: 528 };
const TOWER = { l: 484, r: 546 };

type Part = "tokens" | "embed" | "lane" | "norm" | "attn" | "add" | "ffn" | "block" | "out";

const INFO: Record<Part, { title: string; text: string }> = {
  tokens: { title: "Tokens", text: "The text, already split into tokens. Three are drawn here; real models process thousands side by side." },
  embed: {
    title: "Embedding + position",
    text: "Each token id fetches its row from the embedding table, and a position vector is added so the model knows the word order. Out comes one vector per token: 768 numbers each in GPT-2 small.",
  },
  lane: {
    title: "Residual stream",
    text: "Each token’s vector travels up its own lane. Every part reads from the lane and adds its result back, so nothing is overwritten and information can flow straight from bottom to top.",
  },
  norm: {
    title: "Layer norm",
    text: "Rescales each token’s vector to an average of 0 and a spread of 1, then applies a learned scale and shift. It keeps the numbers in a healthy range through dozens of blocks.",
  },
  attn: {
    title: "Multi-head attention",
    text: "The only place where tokens talk to each other (the ochre links). Several heads run side by side, each with its own queries, keys and values.",
  },
  add: {
    title: "Add (residual connection)",
    text: "Adds the part’s output back onto the stream: x + f(x). Each part only has to learn a correction, and during training the gradient flows straight down the highway.",
  },
  ffn: {
    title: "Feed-forward network",
    text: "A small two-layer network applied to each token separately (no links between lanes): widen to 4× the size, bend, shrink back. About two thirds of a block’s weights live here.",
  },
  block: {
    title: "Transformer block",
    text: "Attention, then feed-forward, each wrapped in a norm and an add. Every block has this same shape but its own weights. Models stack many of them.",
  },
  out: {
    title: "Output",
    text: "After the last block, a final norm and one big matrix turn each vector into a score for every token in the vocabulary. In a model that writes text, each position predicts the token that comes next.",
  },
};

const PER_BLOCK = 7_087_872; // GPT-2 small block, d = 768
const OUTSIDE = 39_385_344; // token + position embeddings + final norm

function Box({
  x,
  y,
  w,
  h,
  color,
  label,
  sel,
  onClick,
  rx = 10,
  fontSize = 12,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  label: ReactNode;
  sel: boolean;
  onClick: () => void;
  rx?: number;
  fontSize?: number;
}) {
  return (
    <g onClick={onClick} style={{ cursor: "pointer" }}>
      <rect x={x} y={y} width={w} height={h} rx={rx} fill={mix(color, 0.16)} stroke={sel ? C.signal : mix(color, 0.6)} strokeWidth={sel ? 2.5 : 1.25} />
      <text x={x + w / 2} y={y + h / 2 + fontSize / 3} textAnchor="middle" fontSize={fontSize} fontWeight={600} fill={C.ink}>
        {label}
      </text>
    </g>
  );
}

export function TransformerBlockDiagram({ initialBlocks = 12 }: { initialBlocks?: number }) {
  const [sel, setSel] = useState<Part>("lane");
  const [n, setN] = useState(Number(initialBlocks));
  const pick = (p: Part) => () => setSel(p);
  const params = PER_BLOCK * n + OUTSIDE;

  const attnY = 400;
  const ffnY = 250;
  const boxW = 90;
  const boxH = 46;
  const gap = n > 40 ? 1 : n > 16 ? 2 : 3;
  const slabH = (FRAME.b - FRAME.t - gap * (n - 1)) / n;

  const branch = (x: number, y0: number, pillY: number, boxTop: number, boxBottom: number, addY: number) => (
    <g fill="none" stroke={C.ink3} strokeWidth={1.5}>
      <path d={`M${x},${y0} H${x + 67} V${pillY + 9}`} />
      <path d={`M${x + 67},${pillY - 9} V${boxBottom}`} />
      <path d={`M${x + 67},${boxTop} V${addY} H${x + 9}`} />
      <path d={`M${x + 15},${addY - 4} L${x + 10},${addY} L${x + 15},${addY + 4}`} />
    </g>
  );

  return (
    <VizFrame
      title="Inside a transformer"
      hint="Tap any part"
      readouts={
        <>
          <Readout label="blocks" value={n} color={C.signal} big />
          <Readout label="parameters at GPT-2 width" value={`${Math.round(params / 1e6)}M`} color={C.a} />
        </>
      }
      controls={
        <Slider
          label="Blocks stacked"
          value={n}
          min={1}
          max={96}
          step={1}
          onChange={setN}
          format={(v) => (v === 12 ? "12 (GPT-2 small)" : v === 96 ? "96 (GPT-3 depth)" : String(v))}
        />
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label="Diagram of a transformer block with a residual stream for each token">
        <text x={20} y={22} fontSize={13} fill={C.ink3}>
          each position predicts the next token
        </text>

        {/* block frame */}
        <g onClick={pick("block")} style={{ cursor: "pointer" }}>
          <rect
            x={FRAME.l}
            y={FRAME.t}
            width={FRAME.r - FRAME.l}
            height={FRAME.b - FRAME.t}
            rx={18}
            fill={withAlpha(C.violet, 0.03)}
            stroke={sel === "block" ? C.signal : C.lineStrong}
            strokeWidth={sel === "block" ? 2.5 : 1.25}
            strokeDasharray="6 5"
          />
          <text x={LANES[0] + 22} y={FRAME.t + 24} fontSize={14} fontWeight={600} fill={sel === "block" ? C.signal : C.ink2}>
            transformer block
          </text>
        </g>

        {/* residual lanes */}
        {LANES.map((x, i) => (
          <g key={`lane${i}`} onClick={pick("lane")} style={{ cursor: "pointer" }}>
            <line x1={x} x2={x} y1={598} y2={74} stroke={withAlpha(C.violet, sel === "lane" ? 0.55 : 0.32)} strokeWidth={10} strokeLinecap="round" />
            <line
              x1={x}
              x2={x}
              y1={598}
              y2={74}
              stroke={C.violet}
              strokeWidth={2}
              strokeDasharray="4 10"
              className="animate-[dash_1s_linear_infinite] motion-reduce:animate-none"
              style={{ animationDirection: "reverse" }}
            />
            <line x1={x} x2={x} y1={598} y2={74} stroke="transparent" strokeWidth={22} />
          </g>
        ))}

        {/* branches */}
        {LANES.map((x, i) => (
          <g key={`br${i}`}>
            {branch(x, 505, 482, attnY, attnY + boxH, 378)}
            {branch(x, 352, 329, ffnY, ffnY + boxH, 228)}
            <circle cx={x} cy={505} r={3.5} fill={C.ink3} />
            <circle cx={x} cy={352} r={3.5} fill={C.ink3} />
          </g>
        ))}

        {/* attention links between lanes */}
        {LANES.slice(0, -1).map((x, i) => (
          <g key={`link${i}`} stroke={C.grad} strokeWidth={2}>
            <line x1={x + 22 + boxW} x2={LANES[i + 1] + 22} y1={attnY + 16} y2={attnY + 16} strokeDasharray="5 4" />
            <line x1={x + 22 + boxW} x2={LANES[i + 1] + 22} y1={attnY + 30} y2={attnY + 30} strokeDasharray="5 4" />
          </g>
        ))}

        {LANES.map((x, i) => (
          <g key={`parts${i}`}>
            <Box x={x + 37} y={473} w={60} h={18} rx={9} color={C.ink3} label="norm" fontSize={12} sel={sel === "norm"} onClick={pick("norm")} />
            <Box x={x + 22} y={attnY} w={boxW} h={boxH} color={C.grad} label="attention" fontSize={14} sel={sel === "attn"} onClick={pick("attn")} />
            <Box x={x + 37} y={320} w={60} h={18} rx={9} color={C.ink3} label="norm" fontSize={12} sel={sel === "norm"} onClick={pick("norm")} />
            <Box x={x + 22} y={ffnY} w={boxW} h={boxH} color={C.violet} label="feed-forward" fontSize={13} sel={sel === "ffn"} onClick={pick("ffn")} />
            {[378, 228].map((y) => (
              <g key={y} onClick={pick("add")} style={{ cursor: "pointer" }}>
                <circle cx={x} cy={y} r={10} fill={C.surface} stroke={sel === "add" ? C.signal : C.ink2} strokeWidth={sel === "add" ? 2.5 : 1.5} />
                <path d={`M${x - 5},${y} H${x + 5} M${x},${y - 5} V${y + 5}`} stroke={C.ink} strokeWidth={1.75} />
              </g>
            ))}
          </g>
        ))}

        {/* embedding band */}
        <Box x={18} y={546} w={444} h={28} rx={8} color={C.a} label="token embedding + position" fontSize={15} sel={sel === "embed"} onClick={pick("embed")} />

        {/* tokens in */}
        {LANES.map((x, i) => (
          <g key={`tok${i}`} onClick={pick("tokens")} style={{ cursor: "pointer" }}>
            <rect x={x - 30} y={598} width={60} height={28} rx={8} fill={C.surface2} stroke={sel === "tokens" ? C.signal : C.lineStrong} strokeWidth={sel === "tokens" ? 2.5 : 1.25} />
            <text x={x} y={618} textAnchor="middle" fontSize={16} fill={C.ink}>
              {TOKENS[i]}
            </text>
          </g>
        ))}

        {/* output */}
        <Box x={18} y={88} w={444} h={26} rx={8} color={C.signal} label="final norm → a score for every token" fontSize={15} sel={sel === "out"} onClick={pick("out")} />
        {LANES.map((x, i) => (
          <g key={`out${i}`} onClick={pick("out")} style={{ cursor: "pointer" }}>
            <rect x={x - 32} y={38} width={64} height={26} rx={13} fill={mix(C.signal, 0.14)} stroke={mix(C.signal, 0.5)} />
            <text x={x} y={56} textAnchor="middle" fontSize={15} fill={C.signal}>
              → {NEXT[i]}
            </text>
          </g>
        ))}

        {/* the stack */}
        <text x={(TOWER.l + TOWER.r) / 2} y={FRAME.t - 12} textAnchor="middle" fontSize={15} fontWeight={600} fill={C.ink2}>
          ×{n}
        </text>
        <line x1={(TOWER.l + TOWER.r) / 2} x2={(TOWER.l + TOWER.r) / 2} y1={FRAME.t - 4} y2={FRAME.b + 4} stroke={withAlpha(C.violet, 0.4)} strokeWidth={4} />
        {Array.from({ length: n }, (_, k) => {
          const y = FRAME.b - (k + 1) * slabH - k * gap;
          return (
            <rect
              key={k}
              x={TOWER.l}
              y={y}
              width={TOWER.r - TOWER.l}
              height={Math.max(1, slabH)}
              rx={Math.min(4, slabH / 2)}
              fill={k === 0 ? mix(C.signal, 0.25) : mix(C.violet, 0.18)}
              stroke={k === 0 ? C.signal : "none"}
              strokeWidth={1}
              onClick={pick("block")}
              style={{ cursor: "pointer" }}
            />
          );
        })}
        <path
          d={`M${FRAME.r},${FRAME.t + 18} L${TOWER.l},${FRAME.b - slabH} M${FRAME.r},${FRAME.b - 18} L${TOWER.l},${FRAME.b}`}
          stroke={C.signal}
          strokeOpacity={0.4}
          strokeDasharray="3 4"
          fill="none"
        />
      </svg>

      <div className="border-t border-line px-5 py-4" aria-live="polite">
        <p className={clsx("text-sm font-semibold", sel === "attn" ? "text-grad-ink" : sel === "ffn" ? "text-violet" : sel === "embed" ? "text-data-a" : "text-signal")}>
          {INFO[sel].title}
        </p>
        <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{INFO[sel].text}</p>
      </div>
    </VizFrame>
  );
}
