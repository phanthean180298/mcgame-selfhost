/** The bar for quick use: three rows of ten places. The server keeps them among the settings, under the names of the original, so both clients share them. */
import type { Dict } from "./battle.ts";

export const ROW = 10;
export const ROWS = 3;
const [ITEM, SKILL] = [29, 52];
export interface Quick { readonly kind: "item" | "skill"; readonly id: number }
export function quickAt(settings: Dict, place: number): Quick | undefined {
  const [kind, id] = [Number(settings[`st${place}`]), Number(settings[`sid${place}`])];
  return id > 0 && (kind === ITEM || kind === SKILL) ? { kind: kind === ITEM ? "item" : "skill", id } : undefined;
}
export const settingsFor = (place: number, quick: Quick | undefined): readonly (readonly [string, number])[] =>
  quick ? [[`st${place}`, quick.kind === "item" ? ITEM : SKILL], [`sid${place}`, quick.id]] : [[`sid${place}`, 0]];
/** Turns 1 to 3 round. */
export const nextRow = (row: number, step: number): number => (row + step + ROWS) % ROWS;
