/** Tables of the furnace, of the soul training, of the land of trials and of the crystal cards. */
import type { CardData } from "../../src/game/cards.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { FurnaceData, SoulStep } from "../../src/game/furnace.ts";
import type { Prize, TrialsData } from "../../src/game/trials.ts";
import { language, literal, picture, predef, wordsIn, type Save, type Share } from "./eventParts.ts";
import { ROOT, rowsOf } from "./names.ts";

const ITEMS = "1";
const GAINS = 10;
export function packFurnace(save: Save): void {
  const all = language();
  const words = wordsIn(all, "MYSTERY_FURNACE_PANEL");
  const listed = /MYSTERY_FURNACE_PANEL\[8\] = (\[[\s\S]*?\]);/.exec(all)?.[1];
  if (!listed) throw new Error("The stocks of the furnace are not in Language.as");
  const rows = rowsOf("TBL_RECYCLING");
  const worth = new Map(rows.filter(({ type }) => type !== ITEMS).map(({ type, value }) => [Number(type), Number(value)]));
  const stocks = (JSON.parse(listed) as readonly { score: string; name: string; type: number }[]).map(({ score, name, type }) => ({ key: score, name, type, value: worth.get(type) ?? 0 }));
  const steps = rowsOf("TBL_SOUL").toSorted((one, other) => Number(one.id) - Number(other.id)).map((row): SoulStep =>
    ({ need: Number(row.requireNum), gives: Array.from({ length: GAINS }, (_, at) => [Number(row[`prop${at + 1}`]), Number(row[`propNum${at + 1}`])] as const) }));
  const qualities = new Map(rowsOf("TBL_ITEM_TEMPLATE").map(({ id, color }) => [id, Number(color)]));
  const items = Object.fromEntries(rows.filter(({ type }) => type === ITEMS).map(({ itemId, color, value }) => [`${itemId}/${color}`, Number(value)]));
  /** An item that is stored without a quality counts with the one of its kind, as on the server. */
  for (const itemId of new Set(rows.filter(({ type }) => type === ITEMS).map((row) => row.itemId))) {
    const worth = items[`${itemId}/${qualities.get(itemId)}`];
    if (Number(qualities.get(itemId)) <= 0) continue;
    if (worth === undefined) delete items[`${itemId}/0`]; else items[`${itemId}/0`] = worth;
  }
  save("data/furnace.json", JSON.stringify({
    items,
    stocks, steps, names: literal<Record<string, string>>(predef(), "AWAKEN_PROP_DICT"), rules: [words[6]!, words[7]!, wordsIn(all, "TRAIN_SOUL_PANEL", [7])[7]!],
  } satisfies FurnaceData));
}

interface Given { readonly iid: number; readonly n: number }
function listIn<Shape>(panel: string, name: string): Shape {
  const source = readFileSync(join(ROOT, `docs/client/view/view/compDragable/${panel}.as`), "utf8");
  const found = new RegExp(`var ${name}:Array = (\\[[\\s\\S]*?\\]);`).exec(source)?.[1];
  if (!found) throw new Error(`${name} is not in ${panel}.as`);
  return JSON.parse(found) as Shape;
}
const FIRST_TEXT = 15;
const GROUND = 4130220000388;
export function packTrials(save: Save, share: Share): void {
  const words = wordsIn(language(), "TRIALS_MAIN_PANEL");
  const prizes = (all: readonly Given[]): readonly Prize[] => all.map(({ iid, n }) => [iid, n]);
  const first = listIn<readonly (readonly Given[])[]>("TrialsPassMainPanel", "_firstAwardArr");
  const weekly = listIn<readonly { readonly award: readonly Given[] }[]>("TrialsPassAwardPanel", "_floorAwardArr");
  save("data/trials.json", JSON.stringify({ ground: picture(GROUND, share), rules: words[20]!, floors: first.map((each, floor) => ({ words: words[FIRST_TEXT + floor]!, first: prizes(each), weekly: prizes(weekly[floor]!.award) })) } satisfies TrialsData));
}

const CARD_GROUND = 4130090100019;
const FIRST_CARD = 3130090000047;
const FACES = 6;
export function packCards(save: Save, share: Share): void {
  const cards = Array.from({ length: FACES + 1 }, (_, at) => picture(FIRST_CARD + at, share));
  save("data/cards.json", JSON.stringify({ ground: picture(CARD_GROUND, share), back: cards[0]!, faces: cards.slice(1), rules: wordsIn(language(), "CARD_GAME_P")[20]! } satisfies CardData));
}
