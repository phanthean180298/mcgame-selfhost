import type { Point, Size } from "./geometry.ts";

const CELL = 170;
const MAX_ITEMS = 500;

export interface Scattered extends Point {
  /** From 0 up to 1, to pick a drawing. */
  readonly pick: number;
}

/** Small repeatable random generator, so that one map always looks the same. */
function randomFrom(seed: number): () => number {
  let state = (seed * 2654435761 + 1) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function scatter(seed: number, map: Size): readonly Scattered[] {
  const random = randomFrom(seed);
  const cell = Math.max(CELL, Math.sqrt((map.width * map.height) / MAX_ITEMS));
  const columns = Math.floor(map.width / cell);
  const rows = Math.floor(map.height / cell);
  return Array.from({ length: columns * rows }, (_, index) => ({
    x: ((index % columns) + 0.15 + random() * 0.7) * cell,
    y: (Math.floor(index / columns) + 0.15 + random() * 0.7) * cell,
    pick: random(),
  }));
}
