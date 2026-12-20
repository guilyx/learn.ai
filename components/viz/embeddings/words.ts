/**
 * Hand-placed 2D "embeddings" for the meaning map. A real model learns hundreds
 * of numbers per token from billions of words; these 80 numbers are placed by
 * hand so the picture is readable.
 */
import { C } from "@/lib/palette";

export type Group = "animals" | "food" | "places" | "feelings" | "motion" | "people";

export const GROUPS: Record<Group, { label: string; color: string }> = {
  animals: { label: "animals", color: C.a },
  food: { label: "food", color: C.grad },
  places: { label: "places", color: C.good },
  feelings: { label: "feelings", color: C.signalDim },
  motion: { label: "moving", color: C.violet },
  people: { label: "people", color: C.b },
};

export interface MapWord {
  word: string;
  x: number;
  y: number;
  group: Group;
}

/** x, y in [0, 1], y up. */
export const MAP_WORDS: MapWord[] = [
  // animals: pets on the left, wild cats to the right
  { word: "cat", x: 0.12, y: 0.81, group: "animals" },
  { word: "kitten", x: 0.05, y: 0.73, group: "animals" },
  { word: "dog", x: 0.21, y: 0.86, group: "animals" },
  { word: "puppy", x: 0.24, y: 0.76, group: "animals" },
  { word: "horse", x: 0.11, y: 0.95, group: "animals" },
  { word: "lion", x: 0.33, y: 0.94, group: "animals" },
  { word: "tiger", x: 0.39, y: 0.86, group: "animals" },
  // sits between animals and food: it is both
  { word: "chicken", x: 0.1, y: 0.53, group: "animals" },
  // food
  { word: "apple", x: 0.05, y: 0.33, group: "food" },
  { word: "banana", x: 0.1, y: 0.22, group: "food" },
  { word: "bread", x: 0.22, y: 0.36, group: "food" },
  { word: "cheese", x: 0.28, y: 0.27, group: "food" },
  { word: "pizza", x: 0.21, y: 0.13, group: "food" },
  { word: "pasta", x: 0.32, y: 0.06, group: "food" },
  { word: "soup", x: 0.37, y: 0.17, group: "food" },
  // places
  { word: "paris", x: 0.71, y: 0.88, group: "places" },
  { word: "london", x: 0.83, y: 0.93, group: "places" },
  { word: "rome", x: 0.69, y: 0.78, group: "places" },
  { word: "tokyo", x: 0.93, y: 0.84, group: "places" },
  { word: "city", x: 0.81, y: 0.73, group: "places" },
  { word: "town", x: 0.89, y: 0.65, group: "places" },
  { word: "village", x: 0.93, y: 0.55, group: "places" },
  // feelings: good ones left, bad ones right, calm in between
  { word: "happy", x: 0.68, y: 0.32, group: "feelings" },
  { word: "glad", x: 0.63, y: 0.22, group: "feelings" },
  { word: "joyful", x: 0.75, y: 0.4, group: "feelings" },
  { word: "calm", x: 0.79, y: 0.24, group: "feelings" },
  { word: "sad", x: 0.9, y: 0.32, group: "feelings" },
  { word: "angry", x: 0.94, y: 0.19, group: "feelings" },
  { word: "upset", x: 0.85, y: 0.09, group: "feelings" },
  // moving
  { word: "walk", x: 0.45, y: 0.5, group: "motion" },
  { word: "run", x: 0.53, y: 0.45, group: "motion" },
  { word: "sprint", x: 0.6, y: 0.52, group: "motion" },
  { word: "jump", x: 0.5, y: 0.36, group: "motion" },
  { word: "swim", x: 0.41, y: 0.39, group: "motion" },
  // people
  { word: "man", x: 0.49, y: 0.69, group: "people" },
  { word: "woman", x: 0.6, y: 0.69, group: "people" },
  { word: "boy", x: 0.47, y: 0.61, group: "people" },
  { word: "girl", x: 0.58, y: 0.61, group: "people" },
  { word: "king", x: 0.5, y: 0.8, group: "people" },
  { word: "queen", x: 0.61, y: 0.8, group: "people" },
];

export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export function nearestWords(word: string, k = 4) {
  const w = MAP_WORDS.find((m) => m.word === word)!;
  return MAP_WORDS.filter((m) => m.word !== word)
    .map((m) => ({ ...m, d: dist(w, m) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, k);
}
