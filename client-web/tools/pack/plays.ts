/** The lists of "Cách chơi": what there is to do, with the people and maps in the words as links. The program carries a newer list than activity.xml and shows only that one. */
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { Link, Play, Plays, Words } from "../../src/ui/data.ts";
import { fieldsOf, FIELDS } from "./fields.ts";
import { fileOf, pathOf, ROOT, rowsOf, type Row } from "./names.ts";

/** Days count from Sunday, as on the server. The window of the original showed them one day late. */
const [EVERY_DAY, SUNDAY] = ["-1", 0];
const dayOf = (day: string): string => (Number(day) === SUNDAY ? "CN" : String(Number(day) + 1));
function timeOf(time: string): string {
  return time.split(/[#;]/).filter(Boolean).map((one) => {
    const [days, hours = ""] = one.split("|");
    return `${days === EVERY_DAY ? "Mỗi ngày" : `Tuần${days!.split(",").map(dayOf).join("/")}`} ${hours}`.trim();
  }).join(" ");
}
/** The colours of the links differ from list to list. */
const [RED, BLUE, GREEN, ROSE, LEAF] = ["#ff0000", "#0000ff", "#00ff00", "#fe6464", "#87d708"];
const KINDS = ["Activity", "LevelUp", "EarnMoney", "Treasure", "Sports", "FB", "Boss"] as const;
type Kind = (typeof KINDS)[number];
const IN_THE_AIR = "3";
/** Events that nobody in the world hands out are the game's own. */
const NOBODY = "Hệ Thống";

export function packPlays(save: (name: string, data: string) => void, share: (name: string, from: string) => void): void {
  const people = new Map(rowsOf("TBL_NPC").map((row) => [row.id!, row]));
  const maps = new Map(rowsOf("TBL_MAP").map((row) => [row.id!, row]));
  const program = readFileSync(join(ROOT, "docs/client/view/view/compDragable/GameIntroPanel.as"), "utf8");
  const start = program.indexOf('<Panel><Node name="Activity"');
  if (start < 0) throw new Error("GameIntroPanel.as no longer holds the list of activities.");
  const text = program.slice(start, program.indexOf("</Panel>", start));
  const rows = (kind: Kind): readonly Row[] => [...text.matchAll(new RegExp(`<${kind}(${FIELDS})`, "g"))].map(([, words]) => fieldsOf(words!)).filter(({ name }) => name);
  /** A few rows name nobody, though the same event has a person in the first list. */
  const known = new Map(rows("Activity").map((row) => [row.name!.toLowerCase(), row]));
  const personLink = (id: string | undefined, color: string): Link | undefined => {
    const person = people.get(id ?? "");
    return person && { name: person.name!, color, goal: { map: Number(person.posMapId), at: [Number(person.posX), Number(person.posY)], npc: `npc${person.id}` } };
  };
  const mapLink = (id: string | undefined, color: string): Link | undefined => {
    const map = maps.get(id ?? "");
    return map && { name: map.name!, color, goal: { map: Number(id) } };
  };
  const wordsOf = (row: Row, kind: Kind, who: readonly string[], where: readonly string[]): Words => {
    const pages = (row.hid ?? "").split(",").filter(Boolean);
    const clean = (words: string): string => words.replace(/、|，/g, ", ").replace(/[ \t]+/g, " ").replace(/ ,/g, ",");
    return (row.description ?? "").split(/(\|(?:npc|map|help)\d*\|)/i).map((part): string | Link => {
      const [, what, at] = /^\|(npc|map|help)(\d*)\|$/i.exec(part) ?? [];
      if (!what) return clean(part);
      const index = Math.max(0, Number(at || 1) - 1);
      if (what.toLowerCase() === "help") return { name: "Trợ giúp", color: GREEN, help: pages[index] ?? "" };
      if (what.toLowerCase() === "map") return mapLink(where[index], kind === "Boss" ? LEAF : BLUE) ?? "";
      const same = known.get(row.name!.toLowerCase());
      if (!who[index] && same?.npc === NOBODY) return NOBODY;
      return personLink(who[index] ?? (same?.nid ?? "").split(",")[index], kind === "FB" ? ROSE : RED) ?? same?.npc ?? row.npc ?? "";
    }).filter((part) => part !== "");
  };
  const playOf = (kind: Kind, row: Row): Play => {
    const [who, where] = [(row.nid ?? "").split(",").filter(Boolean), (row.mid ?? "").split(",").filter(Boolean)];
    const person = people.get(who[0] ?? "");
    const path = pathOf(row.rescode ?? row.escode ?? "");
    const file = path && fileOf(`icon/${path}`);
    if (file) share(`guide/${basename(path)}`, file);
    const stars = ([["Độ khó", row.hard], ["Exp", row.exp], ["Thần tu", row.sx], ["Bạc", row.money], ["Vật phẩm", row.quality]] as const)
      .map(([name, count]) => [name, Number(count) || 0] as const).filter(([, count]) => count > 0);
    return {
      name: row.name!, level: Number(row.level) || 0, line: row.line ?? "", time: timeOf(row.time ?? ""), words: wordsOf(row, kind, who, where), picture: file ? basename(path) : "",
      who: kind === "FB" ? [personLink(who[0], ROSE) ?? ""] : [row.npc ?? ""], where: where.map((id) => mapLink(id, kind === "Boss" ? LEAF : BLUE)).filter((link): link is Link => link !== undefined),
      ...(stars.length > 0 && kind !== "Activity" ? { stars } : {}), ...(kind === "Boss" && person ? { look: person.resCode!, dye: Number(person.colorCode) || 0, isInTheAir: person.layer === IN_THE_AIR } : {}),
    };
  };
  const [events, levels, money, treasure, sports, dungeons, bosses] = KINDS.map((kind) => rows(kind).map((row) => playOf(kind, row)));
  save("data/plays.json", JSON.stringify({ events: events!, levels: levels!, money: money!, treasure: treasure!, sports: sports!, dungeons: dungeons!, bosses: bosses! } satisfies Plays));
}
