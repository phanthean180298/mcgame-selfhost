/** The shops that take points instead of money, from TBL_CREDIT and the settings of ViewManager. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PointGood, PointShop } from "../../src/game/pointShop.ts";
import { language, type Save } from "./eventParts.ts";
import { ROOT, rowsOf } from "./names.ts";

const EQUIPMENT = "19";
export function packPointShops(save: Save): void {
  const words = language();
  const program = readFileSync(join(ROOT, "docs/client/view/ViewManager.as"), "utf8");
  /** One word or several: the last one written counts. */
  const read = (source: string): readonly string[] => {
    const at = /Language\.NPC_SHOP_PANEL\[(\d+)\]/.exec(source)?.[1];
    const text = at === undefined ? source : [...words.matchAll(new RegExp(`\\bNPC_SHOP_PANEL\\[${at}\\] = (.*);`, "g"))].at(-1)![1]!;
    return [...text.matchAll(/"([^"]*)"/g)].map(([, one]) => one!.trim());
  };
  const names = new Map([...program.matchAll(/SCORENAME_CONFIG\[(\d+)\] = (.*);/g)].map(([, kind, source]) => [kind!, read(source!)[0]!]));
  const goods = rowsOf("TBL_CREDIT").filter((row) => row.isSell !== "0");
  const settings = program.slice(program.indexOf("NPCSHOP_CONFIG:Object"), program.indexOf("MID_MAIN_WARN"));
  const shops: Readonly<Record<string, PointShop>> = Object.fromEntries([...settings.matchAll(/"(\d+)":\{([\s\S]*?)\}/g)].map(([, id, part]) => {
    const field = (name: string): readonly string[] => { const source = new RegExp(`"${name}":(.*?),?$`, "m").exec(part!)![1]!; return read(source); };
    const rows = goods.filter(({ shopId }) => shopId === id).sort((one, two) => Number(one.position) - Number(two.position));
    return [id, {
      name: field("name")[0]!, hint: field("hint")[0]!, tabs: field("data"), score: field("score")[0]!, key: field("prop")[0]!, points: names.get(rows[0]?.cType1 ?? "") ?? "điểm",
      goods: rows.map((row): PointGood => ({ id: Number(row.id), equipment: row.type === EQUIPMENT, template: Number(row.itemId), bound: row.bind === "1", cost: Number(row.cNum1), tab: Number(row.tab), limit: Number(row.limitType), most: Number(row.limitNum) })),
    } satisfies PointShop] as const;
  }));
  save("data/pointShops.json", JSON.stringify(shops));
  console.log(Object.entries(shops).map(([id, { name, goods: all }]) => `${id} ${name}: ${all.length}`).join(", "));
}
