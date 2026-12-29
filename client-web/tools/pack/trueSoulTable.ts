/** Tree, forms and chips of the true soul of pets, and the nine floors of "Kiếp Nạn Vô Ưu". */
import type { NineBossData } from "../../src/game/nineBoss.ts";
import { PROPS, type Gain, type SoulTreeData } from "../../src/game/trueSoul.ts";
import { language, picture, type Save, type Share } from "./eventParts.ts";
import { rulesAt } from "./gameRules.ts";
import { rowsOf, type Row } from "./names.ts";

const UI = 4_130_220_000_000;
const BOSSES = 3_130_090_000_037;
const [FLOORS, FLOOR_WORDS, BOSS_RULES] = [9, 21, 33];
const gainsOf = (row: Row): readonly Gain[] => Array.from({ length: 8 }, (_, at): Gain => [Number(row[`pT${at + 1}`]), Number(row[`pN${at + 1}`])]).filter(([prop]) => prop > 0);
export function packTrueSoul(save: Save, share: Share): void {
  const words = language();
  const ui = (number: number): string => picture(UI + number, share);
  const sorted = (table: string, key: string): readonly Row[] => rowsOf(table).toSorted((one, two) => Number(one[key]) - Number(two[key]));
  save("data/trueSoul.json", JSON.stringify({
    tree: sorted("TBL_PRS_TREE", "level").map((row) => ({ cost: Number(row.costStone), gains: gainsOf(row) })),
    forms: sorted("TBL_PRS_SHOW", "position").map((row) => ({ id: Number(row.id), name: row.name!, look: row.resCode!, isSpecial: row.tab === "1", need: Number(row.needChipId), count: Number(row.needNum), gains: gainsOf(row) })),
    chips: sorted("TBL_PRS_CHIP", "position").map((row) => ({ id: Number(row.id), name: row.name!, picture: picture(row.iconCode!, share), cost: Number(row.costCrystal) })),
    names: Object.fromEntries(PROPS.map((prop) => [prop, rulesAt(words, "PRS_PROP_TIP", prop).replace(/\s*\+$/, "")])),
    pictures: { ground: ui(616), pods: ui(617), trees: [608, 609, 610, 611, 612].map(ui), tops: [603, 604, 605, 606, 607].map(ui), dark: ui(619), now: ui(620), light: ui(621), collect: [613, 614, 615].map(ui), side: ui(618) },
    rules: rulesAt(words, "PRS_PANEL", 38), formRules: rulesAt(words, "PRS_PANEL", 39), crystalHelp: rulesAt(words, "PRS_PANEL", 43),
  } satisfies SoulTreeData));
  save("data/nineBoss.json", JSON.stringify({ rules: rulesAt(words, "NINE_BOSS", BOSS_RULES), floors: Array.from({ length: FLOORS }, (_, at) => ({ picture: picture(BOSSES + at + 1, share), words: rulesAt(words, "NINE_BOSS", FLOOR_WORDS + at + 1) })) } satisfies NineBossData));
}
