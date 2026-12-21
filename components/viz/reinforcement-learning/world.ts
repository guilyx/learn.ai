/**
 * The chapter's small gridworld, shared by the lesson visuals.
 *
 *   . . . S . .      S  start
 *   . # g # . #      g  small prize, +2, ends the episode
 *   . . . . . .      G  big prize, +10, ends the episode
 *   . # . # T G      T  trap, −10 and back to the start
 *                    #  wall: you bump and stay put
 *
 * Every move costs 1 point (−1), except a move onto a prize or a trap, which pays that instead.
 * The same world (and the same numbers) appears in the lessons' Python cells.
 */

export const LAYOUT = ["...S..", ".#g#.#", "......", ".#.#TG"] as const;
export const ROWS = LAYOUT.length;
export const COLS = LAYOUT[0].length;
export const N = ROWS * COLS;

export type Kind = "open" | "wall" | "small" | "big" | "trap" | "start";

const KIND: Record<string, Kind> = { ".": "open", "#": "wall", g: "small", G: "big", T: "trap", S: "start" };
export const CELLS: Kind[] = LAYOUT.join("").split("").map((ch) => KIND[ch]);
export const START = CELLS.indexOf("start");

export const REWARD = { step: -1, small: 2, big: 10, trap: -10 } as const;

/** up, right, down, left */
export const MOVES: [number, number][] = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];
export const ARROW = ["↑", "→", "↓", "←"] as const;
export const MOVE_NAME = ["up", "right", "down", "left"] as const;

export const rc = (s: number): [number, number] => [Math.floor(s / COLS), s % COLS];
export const label = (s: number) => {
  const [r, c] = rc(s);
  return `(${r},${c})`;
};

/** Squares the agent can stand on. */
export const isLive = (s: number) => CELLS[s] === "open" || CELLS[s] === "start";
export const LIVE = CELLS.map((_, s) => s).filter(isLive);

export type Event = "move" | "bump" | "trap" | "small" | "big";
export type Outcome = { next: number; reward: number; done: boolean; event: Event };

export function step(s: number, a: number): Outcome {
  const [r, c] = rc(s);
  const nr = r + MOVES[a][0];
  const nc = c + MOVES[a][1];
  if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) return { next: s, reward: REWARD.step, done: false, event: "bump" };
  const n = nr * COLS + nc;
  const k = CELLS[n];
  if (k === "wall") return { next: s, reward: REWARD.step, done: false, event: "bump" };
  if (k === "trap") return { next: START, reward: REWARD.trap, done: false, event: "trap" };
  if (k === "small") return { next: n, reward: REWARD.small, done: true, event: "small" };
  if (k === "big") return { next: n, reward: REWARD.big, done: true, event: "big" };
  return { next: n, reward: REWARD.step, done: false, event: "move" };
}

/** One-step lookahead: reward of each move plus γ × the value of where it lands. */
export function lookahead(V: number[], s: number, gamma: number) {
  return MOVES.map((_, a) => {
    const o = step(s, a);
    return o.reward + (o.done ? 0 : gamma * V[o.next]);
  });
}

/**
 * Value iteration. Returns the values after `sweeps` sweeps (or once they stop changing),
 * plus how many sweeps changed something.
 */
export function valueIteration(gamma: number, sweeps = 500) {
  let V = new Array(N).fill(0);
  let done = 0;
  for (let k = 0; k < sweeps; k++) {
    const next = V.map((_, s) => (isLive(s) ? Math.max(...lookahead(V, s, gamma)) : 0));
    const change = Math.max(...next.map((v, s) => Math.abs(v - V[s])));
    if (change < 1e-9) break;
    V = next;
    done = k + 1;
  }
  return { V, sweeps: done };
}

/** Indices of the best moves (all of them when there's a tie). */
export function bestMoves(q: number[], tol = 1e-9) {
  const m = Math.max(...q);
  return q.map((v, a) => (v >= m - tol ? a : -1)).filter((a) => a >= 0);
}

/** Follow the best move from `s` until a prize, a trap or a loop. */
export function followPolicy(choose: (s: number) => number, from = START, max = 30) {
  const path = [from];
  let s = from;
  for (let i = 0; i < max; i++) {
    const o = step(s, choose(s));
    if (o.event === "trap") return { path, end: "trap" as const };
    path.push(o.next);
    if (o.done) return { path, end: o.event as "small" | "big" };
    if (path.indexOf(o.next) < path.length - 1) return { path, end: "loop" as const };
    s = o.next;
  }
  return { path, end: "loop" as const };
}

export const argmax = (q: number[]) => q.reduce((best, v, a) => (v > q[best] ? a : best), 0);

/* ───────────── Q-learning (used by the Q-learning visual) ───────────── */

export type QTable = number[][];
export const emptyQ = (): QTable => Array.from({ length: N }, () => [0, 0, 0, 0]);

/** ε-greedy: a random move with chance ε, else the best guess (the first one, on a tie). */
export function chooseMove(Q: QTable, s: number, epsilon: number, rand: () => number) {
  if (rand() < epsilon) return Math.floor(rand() * 4);
  return argmax(Q[s]);
}

/** One move of Q-learning. Mutates Q. */
export function qStep(Q: QTable, s: number, epsilon: number, alpha: number, gamma: number, rand: () => number) {
  const a = chooseMove(Q, s, epsilon, rand);
  const o = step(s, a);
  const target = o.done ? o.reward : o.reward + gamma * Math.max(...Q[o.next]);
  Q[s][a] += alpha * (target - Q[s][a]);
  return { a, ...o };
}

/** A whole practice run from `start`, at most `max` moves. Returns the number of moves. */
export function qEpisode(Q: QTable, start: number, epsilon: number, alpha: number, gamma: number, rand: () => number, max = 100) {
  let s = start;
  for (let t = 1; t <= max; t++) {
    const o = qStep(Q, s, epsilon, alpha, gamma, rand);
    if (o.done) return t;
    s = o.next;
  }
  return max;
}
