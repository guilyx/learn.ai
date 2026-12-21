"use client";

import { useState, type ReactNode } from "react";
import { Readout, Segmented, VizFrame } from "@/components/viz/kit";
import { C, mix } from "@/lib/palette";
import { CartPoleScene, mono } from "./Scene";

/**
 * The same five words (state, action, reward, policy, training) across five very
 * different problems. Pick a world; the picture and the table change, the loop doesn't.
 */

type Key = "cartpole" | "atari" | "go" | "robot" | "chat";

interface World {
  label: string;
  year: string;
  source: string;
  state: string;
  actions: string;
  reward: string;
  policy: string;
  training: string;
}

const WORLDS: Record<Key, World> = {
  cartpole: {
    label: "Cart-pole",
    year: "1983",
    source: "Barto, Sutton & Anderson",
    state: "4 numbers: position, speed, angle, spin",
    actions: "2: push left or push right",
    reward: "+1 for every step the pole stays up",
    policy: "One neuron with 4 weights (your project)",
    training: "REINFORCE with a baseline, about 1,000 episodes",
  },
  atari: {
    label: "Atari",
    year: "2015",
    source: "DQN, Mnih et al.",
    state: "The last 4 screen images, shrunk to 84 × 84 grey pixels",
    actions: "Between 4 and 18 joystick moves, depending on the game",
    reward: "The change in the game's score, clipped to −1, 0 or +1",
    policy: "A convolutional network (chapter 10) with one Q-value per move; play the biggest",
    training: "Q-learning with a replay buffer and a target network: 50 million frames per game",
  },
  go: {
    label: "Go",
    year: "2016",
    source: "AlphaGo, Silver et al.",
    state: "The 19 × 19 board, described by 48 feature planes",
    actions: "Any legal point: up to 361 moves",
    reward: "+1 for a win, −1 for a loss, only when the game ends",
    policy: "A 13-layer convolutional network giving a probability for every point, plus a value network and tree search",
    training: "First copy 30 million expert moves, then policy gradients from games against earlier versions of itself",
  },
  robot: {
    label: "Robots",
    year: "2019",
    source: "e.g. ANYmal, Hwangbo et al.",
    state: "Joint angles and speeds, the body's tilt, the command to follow",
    actions: "A target for every motor, many times a second: continuous numbers, not a menu",
    reward: "Written by engineers: follow the command, use little energy, don't fall",
    policy: "A neural network that outputs one number per motor",
    training: "Policy gradients in a physics simulator, then moved onto the real robot",
  },
  chat: {
    label: "Chat",
    year: "2022",
    source: "InstructGPT, Ouyang et al.",
    state: "The prompt and the reply written so far",
    actions: "The next token: one of about 50,000",
    reward: "A reward model's score for the finished reply, minus a penalty for drifting from the starting model",
    policy: "The language model itself, a transformer (chapter 15)",
    training: "PPO, a policy-gradient method, on prompts people had sent",
  },
};

const ORDER: Key[] = ["cartpole", "atari", "go", "robot", "chat"];

export function RLWorlds({ initial = "cartpole" }: { initial?: Key }) {
  const [key, setKey] = useState<Key>(initial);
  const w = WORLDS[key];
  return (
    <VizFrame
      title="One loop, five worlds"
      hint="Pick a world"
      readouts={
        <>
          <Readout label="year" value={w.year} />
          <Readout label="source" value={w.source} />
        </>
      }
      controls={<Segmented<Key> options={ORDER.map((k) => ({ value: k, label: WORLDS[k].label }))} value={key} onChange={setKey} />}
      caption="The pictures are sketches. The facts come from the papers named above."
    >
      <div className="border-b border-line">
        <Picture which={key} />
      </div>
      <dl className="grid grid-cols-[minmax(5.5rem,auto)_1fr] gap-x-4 gap-y-2.5 px-5 py-4 text-[0.95rem] leading-snug">
        <Row k="State" color={C.a}>
          {w.state}
        </Row>
        <Row k="Actions" color={C.gradInk}>
          {w.actions}
        </Row>
        <Row k="Reward" color={C.good}>
          {w.reward}
        </Row>
        <Row k="Policy" color={C.signal}>
          {w.policy}
        </Row>
        <Row k="Trained with" color={C.ink3}>
          {w.training}
        </Row>
      </dl>
    </VizFrame>
  );
}

function Row({ k, color, children }: { k: string; color: string; children: ReactNode }) {
  return (
    <>
      <dt className="font-mono text-xs font-semibold tracking-wide uppercase" style={{ color, paddingTop: 3 }}>
        {k}
      </dt>
      <dd className="text-ink-2">{children}</dd>
    </>
  );
}

const PW = 400;
const PH = 170;

function Picture({ which }: { which: Key }) {
  if (which === "cartpole") return <CartPoleScene state={[0.4, 0, 0.09, 0]} height={PH} push={1} poleColor={C.signal} ticks={false} label="A cart-pole: the pole leans right and the cart is pushed right" />;
  return (
    <svg
      viewBox={`0 0 ${PW} ${PH}`}
      className="mx-auto block max-h-[230px] w-full select-none"
      role="img"
      aria-label={`A sketch of the ${WORLDS[which].label.toLowerCase()} example`}
    >
      {which === "atari" && <Atari />}
      {which === "go" && <GoBoard />}
      {which === "robot" && <Robot />}
      {which === "chat" && <Chat />}
    </svg>
  );
}

function Atari() {
  // four stacked frames of a bat-and-ball game
  const cols = 16;
  const rows = 11;
  const cell = 9;
  const frames = [0, 1, 2, 3];
  return (
    <g>
      {frames.map((f) => {
        const ox = 95 + f * 22;
        const oy = 12 + f * 6;
        const bx = 5 + f;
        const by = 6 - f;
        return (
          <g key={f} transform={`translate(${ox} ${oy})`} opacity={f === 3 ? 1 : 0.35 + f * 0.15}>
            <rect width={cols * cell} height={rows * cell} fill={C.surface2} stroke={C.lineStrong} />
            {Array.from({ length: cols }, (_, i) => (
              <rect key={i} x={i * cell} y={cell} width={cell - 1} height={cell - 2} fill={mix(C.a, 0.25 + ((i * 7) % 5) * 0.08)} shapeRendering="crispEdges" />
            ))}
            <rect x={bx * cell} y={by * cell} width={cell - 1} height={cell - 1} fill={C.ink} />
            <rect x={(6 + f) * cell} y={(rows - 1) * cell} width={cell * 3} height={cell - 2} fill={C.signal} />
          </g>
        );
      })}
      <text x={PW / 2} y={PH - 8} textAnchor="middle" fontSize={11} fill={C.ink3} fontFamily={mono}>
        4 frames of 84 × 84 pixels in, one Q-value per move out
      </text>
    </g>
  );
}

function GoBoard() {
  const n = 9;
  const s = 15;
  const ox = 70;
  const oy = 18;
  const stones: [number, number, 0 | 1][] = [
    [2, 2, 0], [3, 3, 1], [2, 4, 0], [4, 2, 1], [5, 5, 0], [6, 3, 1], [3, 6, 0], [6, 6, 1], [4, 4, 0], [5, 3, 1],
  ];
  return (
    <g>
      <rect x={ox - 12} y={oy - 12} width={(n - 1) * s + 24} height={(n - 1) * s + 24} rx={6} fill={mix(C.grad, 0.25)} />
      {Array.from({ length: n }, (_, i) => (
        <g key={i} stroke={C.ink2} strokeWidth={0.8}>
          <line x1={ox} x2={ox + (n - 1) * s} y1={oy + i * s} y2={oy + i * s} />
          <line y1={oy} y2={oy + (n - 1) * s} x1={ox + i * s} x2={ox + i * s} />
        </g>
      ))}
      {stones.map(([i, j, c], k) => (
        <circle key={k} cx={ox + i * s} cy={oy + j * s} r={6.5} fill={c ? C.surface : C.ink} stroke={C.ink} strokeWidth={1} />
      ))}
      {[[5, 4, 0.32], [4, 5, 0.21], [2, 6, 0.09]].map(([i, j, p], k) => (
        <circle key={`p${k}`} cx={ox + i * s} cy={oy + j * s} r={4 + p * 18} fill={C.signal} opacity={0.45} />
      ))}
      <text x={ox + (n - 1) * s + 32} y={oy + 44} fontSize={12} fill={C.signal} fontFamily={mono}>
        policy: a probability
      </text>
      <text x={ox + (n - 1) * s + 32} y={oy + 60} fontSize={12} fill={C.signal} fontFamily={mono}>
        for every point
      </text>
      <text x={PW / 2} y={PH - 6} textAnchor="middle" fontSize={11} fill={C.ink3} fontFamily={mono}>
        9 × 9 shown; AlphaGo played on 19 × 19
      </text>
    </g>
  );
}

function Robot() {
  const body = { x: 40, y: 50, w: 150, h: 34 };
  const legs = [
    { hx: 58, knee: [46, 110], foot: [62, 146] },
    { hx: 86, knee: [100, 108], foot: [88, 146] },
    { hx: 144, knee: [132, 110], foot: [148, 146] },
    { hx: 172, knee: [186, 108], foot: [174, 146] },
  ];
  return (
    <g>
      <line x1={10} x2={230} y1={148} y2={148} stroke={C.lineStrong} strokeWidth={2} />
      {legs.map((l, i) => (
        <g key={i}>
          <polyline points={`${l.hx},${body.y + body.h} ${l.knee[0]},${l.knee[1]} ${l.foot[0]},${l.foot[1]}`} fill="none" stroke={C.ink2} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={l.knee[0]} cy={l.knee[1]} r={5} fill={C.surface} stroke={C.grad} strokeWidth={2.5} />
          <circle cx={l.hx} cy={body.y + body.h} r={5} fill={C.surface} stroke={C.grad} strokeWidth={2.5} />
        </g>
      ))}
      <rect x={body.x} y={body.y} width={body.w} height={body.h} rx={10} fill={C.surface3} stroke={C.ink2} strokeWidth={1.5} />
      <text x={222} y={78} fontSize={12} fill={C.gradInk} fontFamily={mono}>
        a motor in every joint,
      </text>
      <text x={222} y={95} fontSize={12} fill={C.gradInk} fontFamily={mono}>
        one number each
      </text>
    </g>
  );
}

function Chat() {
  const cands = [
    { t: "Lower", p: 0.41 },
    { t: "Put", p: 0.22 },
    { t: "Place", p: 0.17 },
    { t: "Boil", p: 0.09 },
  ];
  return (
    <g fontFamily="var(--font-geist-sans), sans-serif">
      <rect x={178} y={10} width={208} height={32} rx={14} fill={C.surface3} />
      <text x={193} y={31} fontSize={14} fill={C.ink}>
        How do I boil an egg?
      </text>
      <rect x={14} y={54} width={132} height={32} rx={14} fill={mix(C.signal, 0.12)} stroke={mix(C.signal, 0.4)} />
      <text x={28} y={75} fontSize={14} fill={C.ink}>
        ▍
      </text>
      <text x={42} y={75} fontSize={12} fill={C.ink3} fontFamily={mono}>
        next token?
      </text>
      {cands.map((c, i) => (
        <g key={c.t} transform={`translate(162 ${60 + i * 25})`}>
          <text x={0} y={12} fontSize={13} fill={C.ink2} fontFamily={mono}>
            {c.t}
          </text>
          <rect x={52} y={2} width={c.p * 260} height={12} rx={3} fill={C.signal} opacity={0.85} />
          <text x={58 + c.p * 260} y={12} fontSize={11} fill={C.ink3} fontFamily={mono}>
            {c.p.toFixed(2)}
          </text>
        </g>
      ))}
    </g>
  );
}
