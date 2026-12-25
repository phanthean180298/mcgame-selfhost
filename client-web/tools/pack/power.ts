/** Tables and pictures of the windows that make a character or its pet stronger. Run alone with: node tools/pack/power.mjs */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Library } from "../../../client-demo/tools/original/pictures.ts";
import { readMainMovie } from "../../../client-demo/tools/original/swf.ts";
import { PICTURES } from "../../folders.ts";
import type { MedalData, MedalRow } from "../../src/game/medals.ts";
import type { TalentData, TalentRow } from "../../src/game/petTalents.ts";
import { fileOf, pathOf, ROOT, rowsOf } from "./names.ts";
import { sharpOf } from "./sharp.ts";

const MAIN_MOVIE = "frontend/s/sv/6a41a5ba5c0006ab4e0c1321a2b05027";
const OUT = join(PICTURES, "art");
const count = (value: string | undefined): number => Number(value) || 0;
const save = (name: string, data: unknown): void => { mkdirSync(join(OUT, "data"), { recursive: true }); writeFileSync(join(OUT, `data/${name}.json`), JSON.stringify(data)); };
/** Texts of the original are cut into lines for its narrow boxes. */
const plain = (words: string): string => words.replace(/<[^>]*>/g, "").replace(/\s*\\?\\n\s*/g, "\n").trim();
const language = readFileSync(join(ROOT, "docs/client/config/Language.as"), "utf8");
/** The last of several texts with the same number is the one the original shows. */
const wordsAt = (name: string, at: number | string): string => plain([...language.matchAll(new RegExp(`\\b${name}\\[${at}\\] = "((?:[^"\\\\]|\\\\.)*)"`, "g"))].at(-1)?.[1] ?? "");

/** Copies a picture under its own path, sharpened if there is one, and gives the path. */
function iconOf(code: string | undefined): string {
  const path = code && pathOf(code);
  const file = path && (sharpOf(`icons/${path.replace(/\.\w+$/, "")}`) ?? fileOf(`icon/${path}`));
  if (!path || !file) return "";
  const to = join(OUT, "icons", path);
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(file, to);
  return path;
}
function pictureOf(name: string, code: number): void {
  const path = pathOf(String(code));
  const file = path && fileOf(`icon/${path}`);
  if (!file) throw new Error(`${name} was not found.`);
  mkdirSync(join(OUT, "power"), { recursive: true });
  copyFileSync(file, join(OUT, `power/${name}.png`));
}

/** The properties in the order of the original's summary, with the number each has in the tables. */
const TALENT_PROPERTIES = [1, 2, 6, 7, 4, 5, 9, 8, 13, 31, 11, 10, 61, 58, 32, 59, 60, 62, 63];
const propertyName = (kind: number): string => { const at = TALENT_PROPERTIES.indexOf(kind); return at < 0 ? "" : wordsAt("TALENT_PANEL_INFOU", at); };
/** Small pictures of the program itself, as drawings. */
const TALENT_SIGNS = { "talent-up": 906, "talent-back": 599, "talent-next": 1204 } as const;
const [TALENT_PAGE, TALENT_LEVEL] = [4130220000334, 4130220000338];
function packTalents(): void {
  const rows = rowsOf("TBL_PET_TALENT").map((row): readonly [string, TalentRow] => [row.id!, [
    (row.name ?? "").trim(), iconOf(row.iconCode), count(row.lv), plain((row.desc ?? "").replace(/\n/g, "\\n")), count(row.exp), count(row.p), count(row.rlv), count(row.sid), count(row.upExp), count(row.basicTid), propertyName(count(row.propType)), count(row.propVal), row.preflag === "1" ? "%" : ""]]);
  for (const page of [0, 1, 2, 3]) pictureOf(`talents-${page + 1}`, TALENT_PAGE + page);
  for (const level of [0, 1, 2, 3, 4, 5]) pictureOf(`talent-level-${level}`, TALENT_LEVEL + level);
  pictureOf("talent-bench", 4130220000344);
  const program = new Library(readMainMovie(join(ROOT, MAIN_MOVIE)));
  for (const [name, id] of Object.entries(TALENT_SIGNS)) writeFileSync(join(OUT, `power/${name}.svg`), program.svg(id, 1)?.source ?? "");
  save("petTalents", { rows: Object.fromEntries(rows), guides: [wordsAt("TALENT_PANEL_U", 15), wordsAt("TALENT_PANEL_FUNC_U", 24)], order: TALENT_PROPERTIES.map(propertyName) } satisfies TalentData);
}
/** The names of the properties by their number in the table of medals, as numbers of the texts. */
const MEDAL_PROPERTIES: Readonly<Record<number, number | string>> = {
  1: "0xFF", 2: "0x0100", 3: "0x0101", 4: 258, 5: 259, 6: 260, 7: 261, 8: 262, 9: 263, 10: 264, 11: 265, 12: 266, 13: 267, 14: 268, 15: 564, 16: 565, 17: 566, 18: 567, 19: 568, 20: 569, 21: 570, 22: 571, 23: 572,
  31: 558, 32: 563, 34: 477, 58: 562, 59: 573, 60: 574, 61: 578, 62: 579, 63: 580,
};
const medalProperty = (kind: number): string => { const at = MEDAL_PROPERTIES[kind]; return at === undefined ? "" : wordsAt("GAMEPREDEF_S", at); };
const [MEDAL_RING, MEDAL_RING_LIT] = [4130220000207, 4130220000208];
function packMedals(): void {
  const rows = rowsOf("TBL_MEDAL").map((row): readonly [string, MedalRow] => [row.id!, [
    (row.name ?? "").trim(), iconOf(row.iconCode), count(row.level), plain((row.desc ?? "").replace(/\n/g, "\\n")), count(row.q), count(row.sid), count(row.clevel), count(row.exp), count(row.upExp), count(row.basicTid),
    medalProperty(count(row.propType)), count(row.propVal), row.preflag === "1" ? "%" : "", (row.joinTid ?? "").split("|").map(Number).filter((one) => one > 0)]]);
  pictureOf("medal-ring", MEDAL_RING);
  pictureOf("medal-ring-lit", MEDAL_RING_LIT);
  const guide = (at: number): string => wordsAt("MEDAL_P", at);
  save("medals", { rows: Object.fromEntries(rows), guides: { play: guide(46), pet: guide(47), hero: guide(53), breakUp: guide(49), raise: guide(48) } } satisfies MedalData);
}
export function packPower(): void {
  packMedals();
  packTalents();
}
