/** The pets of "Sách Tiến Hóa" with everything the window tells about them, its ground, its two stamps, and the scroll that unrolls on it. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { BookData, BookEntry } from "../../src/game/petBook.ts";
import { Library } from "../../../client-demo/tools/original/pictures.ts";
import { readMovie } from "../../../client-demo/tools/original/swf.ts";
import { fileOf, original, pathOf, ROOT, rowsOf } from "./names.ts";

const [PAPER, CLOSED, OPEN] = ["4130220000214", "4130220000220", "4130220000221"] as const;
const [TALENTS, HIDDEN] = [["Strength", "Agility", "Stamina", "Intelligence", "Energy"], ["Critical", "Combo", "Counter", "Hit", "Dodge"]] as const;
const GUIDE = /PET_HANDBOOK_PANEL_U\[98\] = "((?:[^"\\]|\\.)*)"/g;
/** The film of the scroll (juanzhou_mc) moves only these two pictures: the sheet, and one roller for both ends. */
const [FILM, SCROLL] = ["resource/creature/NPC_FUNC_400040.swf", [["sheet", 5], ["roller", 8]]] as const;
const count = (value: string | undefined): number => Number(value) || 0;

export function packPetBook(save: (name: string, words: string) => void, share: (path: string, file: string) => void): void {
  const picture = (code: string | undefined): string => {
    const path = code ? pathOf(code) : undefined;
    const file = path && fileOf(`icon/${path}`);
    if (!path || !file) throw new Error(`The picture ${code} of the pet book is missing`);
    share(`icons/${path}`, file);
    return path;
  };
  const pets = new Map(rowsOf("TBL_CREATURE").map((row) => [row.id!, row]));
  const maps = new Map(rowsOf("TBL_MAP").map(({ id, name }) => [id!, name ?? ""]));
  const entries = rowsOf("TBL_CREATURE_HANDBOOK").map((row): BookEntry => {
    const pet = pets.get(row.relateId ?? "");
    if (!pet) throw new Error(`The entry ${row.id} of the pet book has no pet`);
    return {
      id: count(row.id), kind: count(row.classId), name: row.name!.split("【")[0]!.trim(), pet: count(row.relateId), need: count(row.activeNum1), evolves: count(row.evolutionId) > 0,
      ...(count(row.propType) && count(row.propNum) ? { gives: [count(row.propType), count(row.propNum), row.percentFlag === "1"] as const } : {}),
      skills: [1, 2, 3, 4].map((place) => count(row[`skillId${place}`])), map: maps.get(row.mid ?? "") ?? "", about: (row.discription ?? "").replace(/(\\n|\s)+/g, " ").trim(),
      level: count(pet.useLv), sign: count(pet.classId), rank: count(pet.qLevel), element: count(pet.element), catching: count(pet.catchable), look: pet.resCode ?? "", colour: count(pet.colorCode), icon: picture(pet.iconCode),
      talents: TALENTS.map((name) => count(pet[`apt${name}`])), hidden: HIDDEN.map((name) => count(pet[`prop${name}`])),
    };
  }).toSorted((one, two) => one.kind - two.kind || one.id - two.id);
  const film = new Library(readMovie(original(FILM)!));
  for (const [name, id] of SCROLL) {
    const drawn = film.svg(id);
    if (!drawn) throw new Error(`The ${name} of the pet book has no picture`);
    save(`petBook/${name}.svg`, drawn.source);
  }
  const guide = [...readFileSync(join(ROOT, "docs/client/config/Language.as"), "utf8").matchAll(GUIDE)].at(-1)![1]!.replace(/\\n/g, "\n");
  save("data/petBook.json", JSON.stringify({ entries, paper: picture(PAPER), stamps: [picture(CLOSED), picture(OPEN)], guide } satisfies BookData));
}
