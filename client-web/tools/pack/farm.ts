/** The pictures of the magic manor, taken out of the original program as they are. Run: node tools/pack/farm.mjs */
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Animation } from "../../../client-demo/tools/original/movies.ts";
import { Library } from "../../../client-demo/tools/original/pictures.ts";
import { readMainMovie } from "../../../client-demo/tools/original/swf.ts";
import { PICTURES } from "../../folders.ts";
import type { FarmData, Mineral } from "../../src/game/farm.ts";
import { fileOf, original, pathOf, ROOT, rowsOf } from "./names.ts";

const MAIN = "frontend/s/sv/6a41a5ba5c0006ab4e0c1321a2b05027";
/** Drawings of the main program: the open and the closed ground, the signs, and the buttons that carry their word. */
const DRAWINGS = { ground: 2582, closed: 1644, build: 3211, wait: 3618, plant: 1012, reap: 802, all: 816, clear: 2945, events: 857, manor: 706, store: 931, guard: 549, shop: 1577 } as const;
const HEAD = "3050070000007";
const words = (value: string | undefined): string => (value ?? "").replace(/\\r/g, "").trim();

export function packFarm(): number {
  const folder = join(PICTURES, "art/farm");
  mkdirSync(folder, { recursive: true });
  const copy = (path: string, name: string): void => {
    const file = fileOf(path);
    if (!file) throw new Error(`${path} was not found.`);
    copyFileSync(file, join(folder, name));
  };
  copy("resource/ui/MagicFarm.jpg", "land.jpg");
  copy(`icon/${pathOf(HEAD)!}`, "head.jpg");
  const program = new Library(readMainMovie(join(ROOT, MAIN)));
  for (const [name, id] of Object.entries(DRAWINGS)) {
    const drawing = program.svg(id, 1);
    if (!drawing) throw new Error(`${name} was not found.`);
    writeFileSync(join(folder, `${name}.svg`), drawing.source);
  }
  const creature = (code: string): string => {
    const path = pathOf(code)!;
    const file = original(`resource/${path}`);
    const drawing = file && new Animation(file).frame(1);
    if (!drawing) throw new Error(`${path} was not found.`);
    const name = `${/(\d+)\.swf$/.exec(path)![1]}.svg`;
    writeFileSync(join(folder, name), drawing);
    return name;
  };
  const items = new Map(rowsOf("TBL_ITEM_TEMPLATE").map((row) => [row.id, row]));
  const minerals = rowsOf("TBL_MINERAL_TEMPLATE").map((row): Mineral => {
    const icon = pathOf(row.iconCode!)!;
    const portrait = `${/(\d+)\.jpg$/.exec(icon)![1]}.jpg`;
    copy(`icon/${icon}`, portrait);
    return { id: Number(row.id), name: words(row.name), portrait, picture: creature(row.resCode2!), hue: Number(row.colorCode), price: Number(row.money), energy: Number(row.actPnt), minutes: Number(row.time), count: Number(row.num), item: Number(row.tid), product: words(items.get(row.tid!)?.name) };
  }).sort((one, two) => one.id - two.id);
  writeFileSync(join(PICTURES, "art/data/farm.json"), JSON.stringify({ minerals } satisfies FarmData));
  return minerals.length;
}
