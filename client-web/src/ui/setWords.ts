/** The words over the figure of a character for the two sets of gear, in the places of the original. */
import "./setWords.css";
import { SHINING_WORDS, shiningSet, SIGNED_WORDS, signedSet } from "../game/setBonus.ts";
import type { Dict } from "../game/battle.ts";
import { make } from "./dom.ts";
import { hint } from "./hover.ts";
import { at } from "./original.ts";

type Spot = readonly [left: number, top: number];
const [WIDTH, TALL] = [68, 60];
export function setWords(self: Dict, signed: Spot, shining: Spot): readonly HTMLElement[] {
  const sets = [[signedSet(self), signed, SIGNED_WORDS], [shiningSet(self), shining, SHINING_WORDS]] as const;
  return sets.flatMap(([lines, [left, top], about]) => (lines.length > 0 ? [hint(at(make("p", "set-words", lines.join("\n")), left, top, WIDTH, TALL), about)] : []));
}
