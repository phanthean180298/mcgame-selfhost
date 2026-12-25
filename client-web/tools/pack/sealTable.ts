/** The seals beside the gems of worn gear: what a gem and the stone below it add together, and the arrows between them. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Pair, SealData } from "../../src/game/seals.ts";
import { language, literal, picture, wordsIn, type Save, type Share } from "./eventParts.ts";
import { ROOT } from "./names.ts";

const [FIRST_ARROW, ARROWS] = [4130220000375, 6];
type Raw = Readonly<Record<string, Readonly<Record<string, { readonly n: number; readonly v: number }>>>>;
export function packSeals(save: Save, share: Share): void {
  const program = readFileSync(join(ROOT, "docs/client/view/view/compDragable/StoneSealPanel.as"), "utf8");
  const pairs = Object.entries(literal<Raw>(program, "STONE_SEAL_CONF_EXTRA_PROPERTY")).flatMap(([low, row]) => Object.entries(row).filter(([, { n }]) => n > 0).map(([high, { n, v }]) => [`${low}-${high}`, [n, v] as Pair] as const));
  const words = language();
  save("data/seals.json", JSON.stringify({ pairs: Object.fromEntries(pairs), props: wordsIn(words, "BUFF_PROP_NAME_ARR"), words: wordsIn(words, "STONE_SEAL_PANEL_U"), arrows: Array.from({ length: ARROWS }, (_, at) => picture(FIRST_ARROW + at, share)) } satisfies SealData));
}
