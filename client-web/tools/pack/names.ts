/** File names of the original game: a picture number names a path, and the file is stored under the hash of that path. */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const predef = readFileSync(join(ROOT, "docs/client/predef/GamePredef.as"), "utf8");
const numbers = new Map([...predef.matchAll(/static var (RES_URL_\w+):uint = (\d+);/g)].map(([, name, value]) => [name!, value!]));
const table = (name: string): Map<string, string> =>
  new Map([...predef.matchAll(new RegExp(`${name}\\[(\\w+)\\] = "([^"]*)";`, "g"))].map(([, key, value]) => [numbers.get(key!)!, value!]));
const [folders, kinds, groups, endings] = [table("RES_URL_FOLDER"), table("RES_URL_WORD1"), table("RES_URL_WORD2"), table("RES_URL_EXT")];

/** 2050070000005 is ending 2, kind 050, group 070 and number 000005: creature/PC_MALE_000005.swf */
export function pathOf(code: string): string | undefined {
  const parts = /^(\d)(\d{3})(\d{3})(\d{6})$/.exec(code);
  if (!parts) return undefined;
  const [, ending, kind, group, number] = parts;
  const [k, g] = [String(Number(kind)), String(Number(group))];
  if (!kinds.has(k) || !groups.has(g)) return undefined;
  return `${folders.get(k)}${kinds.get(k)}${groups.get(g)}${number}${endings.get(ending!)}`;
}
/** Where the file of a path lies, or nothing if this copy of the game does not have it. */
export function fileOf(path: string): string | undefined {
  const name = join(ROOT, "frontend/s/res", createHash("md5").update(path).digest("hex"));
  return existsSync(name) ? name : undefined;
}
export function original(path: string): Buffer | undefined {
  const name = fileOf(path);
  return name ? readFileSync(name) : undefined;
}
export type Row = Readonly<Record<string, string>>;
/** The tables of things whose rows the server has in a better state: the export cut texts at quotation marks and mixed up skill books, an opened dungeon gives its thing three times, and the two wing feathers melt into fewer crystals. */
const CORRECTED: Readonly<Record<string, string>> = { TBL_ITEM_TEMPLATE: "data_tbl_item_template", TBL_EQUIPT_TEMPLATE: "data_tbl_equipt_template", TBL_QUEST_AWARD: "data_tbl_quest_award", TBL_RECYCLING: "data_tbl_recycling" };
const CORRECTIONS = ["name", "description", "info", "reqLevel", "gold", "num", "value"] as const;
/** Rows of our own, which only the seeds have: the tool kits, their places in the shop, the goods of the arena of ordinary pets, what Ngũ Sắc Thần Thạch melts into, the longer hunting books with their shop, the bags of pet skill books, and the goals and gifts of the dungeon quests. */
const ADDED: Readonly<Record<string, readonly [seed: string, first: number, last: number]>> = { TBL_EQUIPT_TEMPLATE: ["data_tbl_equipt_template", 2501, 2504], TBL_ITEM_TEMPLATE: ["data_tbl_item_template", 1_000_001, 1_000_033], TBL_SHOP_SLOT: ["data_tbl_shop_slot", 1_000_001, 1_000_106], TBL_RECYCLING: ["data_tbl_recycling", 1302, 1302], TBL_QUEST_REQUIRE: ["data_tbl_quest_require", 9033, 9099], TBL_QUEST_AWARD: ["data_tbl_quest_award", 3691, 3699] };
/** Vietnamese for the texts the export has in Chinese or cut off: table, column, then the rows with their text. The server's rows get them from the same file (cmd/gametexts). */
type Texts = Readonly<Record<string, Readonly<Record<string, readonly { readonly ids: readonly number[]; readonly text: string }[]>>>>;
const TRANSLATIONS = JSON.parse(readFileSync(join(ROOT, "docs/database/translations.json"), "utf8")) as Texts;
const seen = new Map<string, readonly Row[]>();
const camel = (column: string): string => column.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase());

function translated(name: string, rows: readonly Row[]): readonly Row[] {
  const texts = new Map<string, Record<string, string>>();
  for (const [column, entries] of Object.entries(TRANSLATIONS[`data_${name.toLowerCase()}`] ?? {}))
    for (const { ids, text } of entries) for (const id of ids) texts.set(String(id), { ...texts.get(String(id)), [camel(column)]: text });
  return texts.size ? rows.map((row) => (texts.has(row.id!) ? { ...row, ...texts.get(row.id!) } : row)) : rows;
}

/** Rows of a seed file, by id. */
function seeded(seed: string): ReadonlyMap<string, Row> {
  const text = readFileSync(join(ROOT, `supabase/seeds/${seed}.sql`), "utf8");
  const columns = [.../\(([^)]*)\) VALUES/.exec(text)![1]!.matchAll(/"(\w+)"/g)].map(([, name]) => camel(name!));
  const rows = [...text.matchAll(/^\t\(((?:'(?:[^']|'')*'|[^'()])*)\)[,;]$/gm)].map(([, row]) => [...row!.matchAll(/'((?:[^']|'')*)'|([^',\s][^',]*)/g)].map(([, words, plain]) => (words !== undefined ? words.replaceAll("''", "'").replaceAll('\\"', '"') : plain === "NULL" ? "" : plain!)));
  return new Map(rows.map((row) => [row[0]!, Object.fromEntries(columns.map((name, index) => [name, row[index] ?? ""]))]));
}
function read(name: string): readonly Row[] {
  const rows = (JSON.parse(readFileSync(join(ROOT, `docs/database/game_data/${name}.json`), "utf8")) as { records: Row[] }).records;
  const better = CORRECTED[name] ? seeded(CORRECTED[name]) : undefined;
  const corrected = better ? rows.map((row) => ({ ...row, ...Object.fromEntries(CORRECTIONS.map((column) => [column, better.get(row.id!)?.[column]]).filter(([, value]) => value !== undefined)) })) : rows;
  if (!ADDED[name]) return corrected;
  const [seed, first, last] = ADDED[name];
  return [...corrected, ...[...seeded(seed).values()].filter(({ id }) => Number(id) >= first && Number(id) <= last)];
}
export function rowsOf(name: string): readonly Row[] {
  const rows = seen.get(name) ?? translated(name, read(name));
  seen.set(name, rows);
  return rows;
}
