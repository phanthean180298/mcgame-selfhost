/** File names of the original game: a picture number names a path, and the file is stored under the hash of that path. */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const ROOT = new URL("../../../", import.meta.url).pathname;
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
export const rowsOf = (name: string): readonly Row[] => (JSON.parse(readFileSync(join(ROOT, `docs/database/game_data/${name}.json`), "utf8")) as { records: Row[] }).records;
