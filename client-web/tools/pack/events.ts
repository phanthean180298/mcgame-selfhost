/** Pictures of the event windows, taken from the files of the original as they are. Run: node tools/pack/events.mjs */
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { PICTURES } from "../../folders.ts";
import { fileOf, pathOf } from "./names.ts";

const PICTURE_CODES = { "attendance-lucky": "4130220000880", "attendance-surprise": "4130220000881", "attendance-ring": "4130220000884" } as const;

export function packEvents(): number {
  const folder = join(PICTURES, "art/events");
  mkdirSync(folder, { recursive: true });
  for (const [name, code] of Object.entries(PICTURE_CODES)) {
    const path = pathOf(code);
    const file = path && fileOf(`icon/${path}`);
    if (!file) throw new Error(`${name} was not found.`);
    copyFileSync(file, join(folder, `${name}.png`));
  }
  return Object.keys(PICTURE_CODES).length;
}
