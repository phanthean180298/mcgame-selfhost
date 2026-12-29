/** The help pages, the pets on sale and the news, from the texts of the original. Only words are kept, never its HTML. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Guides, HelpPage, PetOnSale } from "../../src/ui/data.ts";
import { fieldsOf, FIELDS, unescape } from "./fields.ts";
import { fileOf, pathOf, ROOT, rowsOf } from "./names.ts";

const FILES = join(ROOT, "frontend/s/sv/profile");

const bare = (html: string): string => unescape(html.replace(/<[^>]*>/g, "")).replace(/、/g, ", ").replace(/>:/g, ":").replace(/\s+/g, " ").trim();
/** A paragraph that is bold from start to end is a heading. An empty one keeps two others apart, and there is never more than one between them. */
function linesOf(html: string): HelpPage["lines"] {
  const all = html.split(/<\/P>/i).map((line) => [bare(line), bare([...line.matchAll(/<B>(.*?)<\/B>/gis)].map(([, words]) => words).join("")).length] as const)
    .map(([words, bold]) => [words, words && bold >= words.length - 2 ? 1 : 0] as const);
  const last = all.findLastIndex(([words]) => words);
  return all.filter(([words], index) => words || (index > 0 && index < last && all[index - 1]![0]));
}
function helpPages(): readonly HelpPage[] {
  const text = readFileSync(join(FILES, "help.xml"), "utf8");
  return [...text.matchAll(new RegExp(`<node(${FIELDS})`, "g"))].map(([, words]) => fieldsOf(words!)).map(({ id, label, data }) => ({ id: id!, name: label!.replace("Giớt thiệu", "Giới thiệu"), chapter: id!.length === 2, lines: linesOf(data ?? "") }));
}

/** The pets of the page "Pet" that the pet shop sells for gold, in the order of the original. A few kinds have one more skill that only the program knows. */
const [PET_SHOP, NOT_SHOWN, GOODS] = ["67", "5", "29"];
function petsOnSale(): Guides["pets"] {
  const program = readFileSync(join(ROOT, "docs/client/view/view/compDragable/GameIntroPanel.as"), "utf8");
  const more = Object.fromEntries([.../spec_skill:Object = \{(.*?)\}/s.exec(program)![1]!.matchAll(/"(\d+)":(\d+)/g)].map(([, kind, skill]) => [kind!, Number(skill)]));
  const kinds = new Map(rowsOf("TBL_CREATURE").map((row) => [row.id!, row]));
  const slots = rowsOf("TBL_SHOP_SLOT").filter(({ sid, st, type }) => sid === PET_SHOP && st !== NOT_SHOWN && type === GOODS);
  const taught = rowsOf("TBL_CREATURE_SKILL");
  const list = program.slice(program.indexOf("<PetList>"), program.indexOf("</PetList>"));
  return [...list.matchAll(new RegExp(`<Pet(${FIELDS})`, "g"))].map(([, words]) => fieldsOf(words!)).flatMap((row): readonly PetOnSale[] => {
    const [kind, good] = [kinds.get(row.cid!), slots.find(({ itemId }) => itemId === row.id)];
    if (!kind || !good || !(Number(good.gold) > 0)) return [];
    return [{ name: row.name!, info: row.description!, look: kind.resCode!, color: Number(kind.colorCode) || 0, level: Number(kind.useLv) || 0, rank: Number(kind.qLevel) || 0, kind: Number(kind.classId), element: Number(kind.element), talents: ["Strength", "Agility", "Stamina", "Intelligence", "Energy"].map((name) => Number(kind[`apt${name}`])),
      skills: [...taught.filter(({ cid }) => cid === row.cid).map(({ sid }) => Number(sid)), ...(more[row.cid!] ? [more[row.cid!]!] : [])].slice(0, 4), good: Number(good.id), gold: Number(good.gold) }];
  });
}
/** The pictures of the six classes: the large ones stand in the window of the character, the small ones in that of another player. */
const BODIES = 6;
/** The ground of the rooms of "Chiến Trường Dũng Sĩ". */
const DUEL_ROOM = "3130090000057";
export function packGuides(save: (name: string, data: string) => void, share: (name: string, from: string) => void): void {
  share("guide/duelroom.jpg", fileOf(`icon/${pathOf(DUEL_ROOM)}`)!);
  for (const sex of ["070", "080"]) for (let body = 1; body <= BODIES; body += 1) {
    for (const size of ["1", "3"]) {
      const path = pathOf(`3050${sex}${size}0000${body}`);
      const file = path && fileOf(`icon/${path}`);
      if (file) share(`guide/person${sex}${size}0000${body}.jpg`, file);
    }
  }
  save("data/guides.json", JSON.stringify({ help: helpPages(), pets: petsOnSale(), news: readFileSync(join(FILES, "info.html"), "utf8").trim() } satisfies Guides));
}
