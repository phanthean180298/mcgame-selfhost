/** The help pages and the lists of things to do, from the texts of the original. Only words are kept, never its HTML. */
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { Guides, HelpPage, PetOnSale, Play } from "../../src/ui/data.ts";
import { fileOf, pathOf, ROOT, rowsOf, type Row } from "./names.ts";

const FILES = join(ROOT, "frontend/s/sv/profile");
const KINDS = [["Activity", "Sự kiện"], ["LevelUp", "Luyện cấp"], ["EarnMoney", "Kiếm tiền"], ["Treasure", "Tầm bảo"], ["Sports", "Thi đấu"], ["FB", "Phụ bản"], ["Boss", "BOSS"]] as const;
const SIGNS: Readonly<Record<string, string>> = { lt: "<", gt: ">", quot: "\"", apos: "'", amp: "&", nbsp: " " };
/** Values may hold a bare ">", so an element is read field by field. */
const FIELDS = String.raw`(?:\s+\w+\s*=\s*"[^"]*")+`;
const unescape = (words: string): string => words.replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code))).replace(/&(lt|gt|quot|apos|amp|nbsp);/g, (_, name: string) => SIGNS[name]!);
const fieldsOf = (words: string): Row => Object.fromEntries([...words.matchAll(/([A-Za-z]+)\s*=\s*"([^"]*)"/g)].map(([, name, value]) => [name!.toLowerCase(), unescape(value!).trim()]));

const bare = (html: string): string => unescape(html.replace(/<[^>]*>/g, "")).replace(/、/g, ", ").replace(/>:/g, ":").replace(/\s+/g, " ").trim();
/** A paragraph that is bold from start to end is a heading. */
function linesOf(html: string): HelpPage["lines"] {
  return html.split(/<\/P>/i).map((line) => [bare(line), bare([...line.matchAll(/<B>(.*?)<\/B>/gis)].map(([, words]) => words).join("")).length] as const)
    .filter(([words]) => words).map(([words, bold]) => [words, bold >= words.length - 2 ? 1 : 0] as const);
}
function helpPages(): readonly HelpPage[] {
  const text = readFileSync(join(FILES, "help.xml"), "utf8");
  return [...text.matchAll(new RegExp(`<node(${FIELDS})`, "g"))].map(([, words]) => fieldsOf(words!)).map(({ id, label, data }) => ({ name: label!.replace("Giớt thiệu", "Giới thiệu"), chapter: id!.length === 2, lines: linesOf(data ?? "") }));
}

/** Days count from Sunday, as on the server. The window of the original showed them one day late. */
const [EVERY_DAY, SUNDAY] = ["-1", 0];
const dayOf = (day: string): string => (Number(day) === SUNDAY ? "CN" : `T${Number(day) + 1}`);
function timeOf(time: string): string {
  return time.split(";").filter(Boolean).map((one) => {
    const [days, hours] = one.split("|");
    const when = hours === "00:00-23:59" ? "cả ngày" : hours ?? "";
    return days === EVERY_DAY || !hours ? `Hằng ngày${when ? `, ${when}` : ""}` : `${days!.split(",").map(dayOf).join(", ")}: ${when}`;
  }).join("; ");
}
function plays(share: (name: string, from: string) => void): Guides["plays"] {
  const people = new Map(rowsOf("TBL_NPC").map((row) => [row.id!, row]));
  const maps = new Map(rowsOf("TBL_MAP").map((row) => [row.id!, row]));
  /** The program carries a newer list than activity.xml, and shows only that one. */
  const program = readFileSync(join(ROOT, "docs/client/view/view/compDragable/GameIntroPanel.as"), "utf8");
  const start = program.indexOf('<Panel><Node name="Activity"');
  if (start < 0) throw new Error("GameIntroPanel.as no longer holds the list of activities.");
  const text = program.slice(start, program.indexOf("</Panel>", start));
  const playOf = (kind: string, row: Row): Play => {
    const [who, where] = [(row.nid ?? "").split(",").filter(Boolean), (row.mid ?? "").split(",").filter(Boolean)];
    const isBoss = kind === "Boss";
    const person = people.get(who[0] ?? "");
    const place = maps.get(where[0] ?? "")?.name ?? "";
    const info = (row.description ?? "").replace(/(?:nhấn (?:vào )?)?\|(npc|map|help)(\d*)\|/gi, (_, what: string, at: string) => {
      const index = Math.max(0, Number(at || 1) - 1);
      if (what === "help") return "xem Trợ giúp";
      return (what === "map" ? maps.get(where[index] ?? "")?.name : people.get(who[index] ?? "")?.name ?? row.npc) ?? "NPC";
    });
    const path = pathOf((isBoss ? person?.iconCode : row.rescode) ?? "");
    const file = path && fileOf(`icon/${path}`);
    if (file) share(`guide/${basename(path)}`, file);
    return {
      name: row.name!, level: Number(row.level) || 0, who: isBoss ? place : person?.name ?? row.npc ?? "", time: timeOf(row.time ?? ""), line: row.line ?? "", info, picture: file ? basename(path) : "",
      ...(isBoss ? (maps.has(where[0] ?? "") ? { goal: { map: Number(where[0]) } } : {}) : person ? { goal: { map: Number(person.posMapId), at: [Number(person.posX), Number(person.posY)] as const, npc: `npc${person.id}` } } : {}),
    };
  };
  return KINDS.map(([kind, name]) => [name, [...text.matchAll(new RegExp(`<${kind}(${FIELDS})`, "g"))].map(([, words]) => fieldsOf(words!)).filter((row) => row.name).map((row) => playOf(kind, row))] as const);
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
    return [{ name: row.name!, info: row.description!, look: kind.resCode!, color: Number(kind.colorCode) || 0, level: Number(kind.useLv) || 0, kind: Number(kind.classId), element: Number(kind.element), talents: ["Strength", "Agility", "Stamina", "Intelligence", "Energy"].map((name) => Number(kind[`apt${name}`])),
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
  save("data/guides.json", JSON.stringify({ help: helpPages(), plays: plays(share), pets: petsOnSale(), news: readFileSync(join(FILES, "info.html"), "utf8").trim() } satisfies Guides));
}
