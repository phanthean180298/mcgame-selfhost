/** Pictures of the event windows, taken from the files of the original as they are, and what the windows list. Run: node tools/pack/events.mjs */
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PICTURES } from "../../folders.ts";
import { bossesOf } from "./bosses.ts";
import { fileOf, pathOf } from "./names.ts";
import { vipGoods } from "./shops.ts";

const PICTURE_CODES = { "attendance-lucky": "4130220000880", "attendance-surprise": "4130220000881", "attendance-ring": "4130220000884", "bosses": "4130220000490" } as const;

export function packEvents(): number {
  const folder = join(PICTURES, "art/events");
  mkdirSync(folder, { recursive: true });
  for (const [name, code] of Object.entries(PICTURE_CODES)) {
    const path = pathOf(code);
    const file = path && fileOf(`icon/${path}`);
    if (!file) throw new Error(`${name} was not found.`);
    copyFileSync(file, join(folder, `${name}.png`));
  }
  mkdirSync(join(PICTURES, "art/data"), { recursive: true });
  for (const [name, data] of [["bosses", bossesOf()], ["vipGoods", vipGoods()]] as const) writeFileSync(join(PICTURES, `art/data/${name}.json`), JSON.stringify(data));
  return Object.keys(PICTURE_CODES).length;
}
