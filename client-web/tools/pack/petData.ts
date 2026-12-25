/** What the pet windows need from the original's tables: the war beasts of the guard, their pictures and the guide texts. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { GuardData, GuardRow } from "../../src/game/petGuard.ts";
import { fileOf, pathOf, ROOT, rowsOf } from "./names.ts";

/** The board behind the beasts and the magic circle of every level, 1 to 5. */
const PICTURES = Array.from({ length: 7 }, (_, index) => String(4130220000810 + index));
const count = (value: string | undefined): number => Number(value) || 0;

export function packPetData(save: (name: string, words: string) => void, share: (path: string, file: string) => void): void {
  const words = readFileSync(join(ROOT, "docs/client/config/Language.as"), "utf8");
  const read = (name: string, at: number): string => (new RegExp(`${name}\\[${at}\\] = "((?:[^"\\\\]|\\\\.)*)"`).exec(words)?.[1] ?? "").replace(/<[^>]*>/g, "").replace(/\\n/g, "\n").trim();
  const rows = rowsOf("TBL_PET_GUARD").map((row): readonly [string, GuardRow] => [`${row.sid}-${row.lev}`, [count(row.num), count(row.gold), [1, 2, 3, 4].map((place) => [count(row[`prop${place}`]), count(row[`propVal${place}`])] as const)]]);
  const pictures = PICTURES.map((code) => pathOf(code)!);
  for (const path of pictures) { const file = fileOf(`icon/${path}`); if (file) share(`icons/${path}`, file); }
  save("data/petGuard.json", JSON.stringify({ rows: Object.fromEntries(rows), pictures, guides: [read("PANEL_PETGUARD", 21), read("PANEL_PETGUARDINSIDE", 22)] } satisfies GuardData));
}
