/**
 * Cart-pole physics, the same equations and constants as the chapter's project
 * (Barto, Sutton & Anderson, 1983, without friction; Euler steps of 0.02 s).
 * The arithmetic is written in the same order as the Python solution, so a run
 * from the same start with the same actions follows the same path.
 */
import { gaussian, rng } from "@/lib/data";

export const GRAVITY = 9.8;
export const CART_MASS = 1.0;
export const POLE_MASS = 0.1;
export const HALF_LENGTH = 0.5;
export const FORCE = 10.0;
export const DT = 0.02;
export const ANGLE_LIMIT = (12 * Math.PI) / 180;
export const X_LIMIT = 2.4;
export const MAX_STEPS = 500;

/** [x, x_dot, angle, angle_dot]: metres, m/s, radians (positive leans right), radians/s */
export type State = [number, number, number, number];

/**
 * One step of the world. `action` is 1 (push right), 0 (push left), or anything in between:
 * the force is FORCE × (2·action − 1), so 0.5 means no push (only used in the hands-on game).
 */
export function step(state: State, action: number): State {
  const [x, xDot, angle, angleDot] = state;
  const force = FORCE * (2 * action - 1);
  const total = CART_MASS + POLE_MASS;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const h = (force + POLE_MASS * HALF_LENGTH * (angleDot * angleDot) * sin) / total;
  const angleAcc = (GRAVITY * sin - h * cos) / (HALF_LENGTH * (4 / 3 - (POLE_MASS * (cos * cos)) / total));
  const xAcc = h - (POLE_MASS * HALF_LENGTH * angleAcc * cos) / total;
  return [x + DT * xDot, xDot + DT * xAcc, angle + DT * angleDot, angleDot + DT * angleAcc];
}

export function fallen(state: State) {
  return Math.abs(state[0]) > X_LIMIT || Math.abs(state[2]) > ANGLE_LIMIT;
}

export const sigmoid = (z: number) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));

/** The one-neuron policy: probability of pushing right. */
export function probRight(w: readonly number[], s: State) {
  return sigmoid(w[0] * s[0] + w[1] * s[1] + w[2] * s[2] + w[3] * s[3]);
}

/** A random start, each number uniform in [−0.05, 0.05], like the project. */
export function randomStart(rand: () => number): State {
  return [0, 0, 0, 0].map(() => -0.05 + 0.1 * rand()) as State;
}

export { gaussian, rng };
