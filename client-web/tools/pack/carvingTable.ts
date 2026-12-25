/** Tables of the carving tower: what each carving gives and costs, the ranks of the master and the prizes of the floors. */
import { CARVINGS, PARTS, STEPS, TOP_FLOOR, TOP_MASTER, type CarvingData } from "../../src/game/carving.ts";
import { language, picture, wordsIn, type Save, type Share } from "./eventParts.ts";
import { rowsOf } from "./names.ts";

/** From PetPVEKPIcon. */
const FIRST_ICON = 4130220002074;
const STATS = [1, 4, 5, 6, 7, 8, 9, 11, 13, 31, 32, 58];
const MASTER_STATS = 5;
const upTo = (count: number): readonly number[] => Array.from({ length: count }, (_, at) => at + 1);
export function packCarvings(save: Save, share: Share): void {
  const [carves, masters, prizes] = ["TBL_CARVE", "TBL_CARVE_MASTER", "TBL_CARVE_AWARD"].map((name) => new Map(rowsOf(name).map((row) => [Number(row.id), row]))) as [Map<number, Record<string, string>>, Map<number, Record<string, string>>, Map<number, Record<string, string>>];
  const [names, words] = [wordsIn(language(), "PROP_NAME_U"), wordsIn(language(), "PET_PVE_PANEL")];
  save("data/carvings.json", JSON.stringify({
    parts: upTo(PARTS).map((part) => upTo(CARVINGS).map((at) => {
      const rows = upTo(STEPS).map((step) => carves.get(part * 1000 + at * 100 + step)!);
      return { stat: Number(rows[0]!.p), amounts: rows.map(({ pv }) => Number(pv)), costs: rows.map(({ costkp }) => Number(costkp)) };
    })),
    masters: upTo(TOP_MASTER).map((id) => upTo(MASTER_STATS).map((at) => [Number(masters.get(id)![`p${at}`]), Number(masters.get(id)![`pv${at}`])] as const)),
    prizes: upTo(TOP_FLOOR).map((floor) => [Number(prizes.get(floor)!.itemId), Number(prizes.get(floor)!.award)] as const),
    names: Object.fromEntries(STATS.map((stat) => [stat, names[stat]!])), icons: Object.fromEntries(STATS.map((stat, at) => [stat, picture(FIRST_ICON + at, share)])),
    towerRules: words[47]!, carvingRules: words[45]!,
  } satisfies CarvingData));
}
