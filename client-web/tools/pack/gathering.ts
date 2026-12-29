/** What yields something on the maps, the gloves of the original and the tool kits, which work as gloves too. */
import type { GatherData } from "../../src/game/gathering.ts";
import { Kind } from "../../src/game/gathering.ts";
import { language, wordsIn } from "./eventParts.ts";
import { rowsOf } from "./names.ts";

const GLOVES = new Set(["1200", "1202"]);
/** The rules in the window: for characters without a limit of strength, and for all others. */
const [FREE_RULES, RULES] = [9, 13];
const KINDS = new Set<number>(Object.values(Kind));
export function packGathering(save: (name: string, words: string) => void): void {
  const spots = rowsOf("TBL_NPC").filter(({ type }) => KINDS.has(Number(type))).map(({ id, type }) => [id!, Number(type)] as const);
  const gloves = rowsOf("TBL_EQUIPT_TEMPLATE").filter(({ type }) => GLOVES.has(type!)).map(({ id, proTime, reqLevel }) => [id!, [Number(proTime), Number(reqLevel) || 0]] as const);
  const words = wordsIn(language(), "PRODUCTPANEL_S");
  const data: GatherData = { rules: [words[FREE_RULES]!, words[RULES]!], spots: Object.fromEntries(spots), gloves: Object.fromEntries(gloves) };
  save("data/gathering.json", JSON.stringify(data));
}
/** A crop has three pictures: the seedling from the table of NPC, and these two, which the server names while it grows. */
const [FIRST_CROP, LAST_CROP, OTHER_CROP] = [121, 148, 155];
export const CROPS: readonly string[] = [...Array.from({ length: LAST_CROP - FIRST_CROP + 1 }, (_, index) => FIRST_CROP + index), OTHER_CROP].map((number) => `2060090000${number}`);
