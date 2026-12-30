/** The achievements, and the daily window: what is on today and what gives points for being active. Run alone with "pnpm pictures deeds". */
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { Achievement, Achievements } from "../../src/game/achievements.ts";
import type { Activity, DailyData, Way } from "../../src/game/daily.ts";
import { fileOf, pathOf, ROOT, rowsOf, type Row } from "./names.ts";

const FIELDS = String.raw`(?:\s+\w+\s*=\s*"[^"]*")+`;
const count = (value: string | undefined): number => Number(value) || 0;
const flat = (words: string | undefined): string => (words ?? "").replace(/\\r|\r/g, "").replace(/\\n/g, "\n").trim();
const fieldsOf = (words: string): Row => Object.fromEntries([...words.matchAll(/([A-Za-z]+)\s*=\s*"([^"]*)"/g)].map(([, name, value]) => [name!.toLowerCase(), value!.trim()]));

/** Switched off in the original data, but earned here since the server has the event: win once in Đấu Trường Đoạt Bảo. */
const EARNED_HERE = new Set(["4016"]);

function achievements(): Achievements {
  const asked = new Map<string, Row[]>();
  for (const row of rowsOf("TBL_ACHIEVEMENT_REQUIRE")) asked.set(row.aid!, [...(asked.get(row.aid!) ?? []), row]);
  return rowsOf("TBL_ACHIEVEMENT").filter(({ id, enable }) => enable === "1" || EARNED_HERE.has(id!)).map((row): Achievement => {
    const needs = asked.get(row.id!) ?? [];
    return {
      id: count(row.id), name: flat(row.name), info: flat(row.description), detail: flat(row.detail), prize: flat(row.desc), kind: count(row.kind), type: count(row.type), color: count(row.color), points: count(row.award), pays: count(row.isAward),
      show: count(needs[0]?.showType), needs: needs.map(({ id, name, num }) => [count(id), flat(name), count(num)] as const),
    };
  });
}

const [TO_PERSON, TO_WINDOW, TO_FIGHT, TO_MAP] = ["1", "2", "3", "4"];
function daily(share: (name: string, from: string) => void): DailyData {
  const people = new Map(rowsOf("TBL_NPC").map((row) => [row.id!, row]));
  const maps = new Map(rowsOf("TBL_MAP").map((row) => [row.id!, row]));
  const wayOf = (kind: string, id: string, map: string): Way | undefined => {
    const person = people.get(id);
    if (kind === TO_WINDOW) return id ? { words: "Mở giao diện", window: count(id) } : undefined;
    if (kind === TO_MAP || (kind === TO_FIGHT && !person)) return maps.has(map) ? { words: "Nhấp chọn chuyển dịch", goal: { map: count(map) } } : undefined;
    return person && maps.has(person.posMapId!) ? { words: kind === TO_PERSON ? person.name!.trim() : "Nhấp chọn chuyển dịch", goal: { map: count(person.posMapId), at: [count(person.posX), count(person.posY)], npc: `npc${person.id}` } } : undefined;
  };
  const source = readFileSync(join(ROOT, "docs/client/view/view/compDragable/DailyActPanel.as"), "utf8");
  const start = source.indexOf('<Node name="Activity"');
  if (start < 0) throw new Error("DailyActPanel.as no longer holds the list of activities.");
  const activities = [...source.slice(start, source.indexOf("</Node>", start)).matchAll(new RegExp(`<Activity(${FIELDS})`, "g"))].map(([, words]) => fieldsOf(words!)).map((row): Activity => {
    const [who, where] = [(row.nid ?? "").split(",").filter(Boolean), (row.mid ?? "").split(",").filter(Boolean)];
    const info = (row.description ?? "").replace(/(?:nhấn (?:vào )?)?\|(npc|map|help)(\d*)\|/gi, (_, what: string, at: string) => {
      const index = Math.max(0, Number(at || 1) - 1);
      if (what === "help") return "xem Trợ giúp";
      return (what === "map" ? maps.get(where[index] ?? "")?.name : people.get(who[index] ?? "")?.name ?? row.npc) ?? "NPC";
    });
    const prizes = Object.values(JSON.parse((row.award || "{}").replace(/[\r\n]+/g, " ").replace(/'/g, "\"")) as Record<string, Row>).map(({ iconCode, description }) => {
      const path = pathOf(iconCode ?? "");
      const file = path && fileOf(`icon/${path}`);
      if (file) share(`deed/${basename(path)}`, file);
      return [description ?? "", file ? basename(path!) : ""] as const;
    });
    const found = wayOf(row.linktype ?? "", who[0] ?? "", where[0] ?? "");
    /** The list has names of its own for the people. */
    const way = found && row.npc && ![TO_WINDOW, TO_FIGHT].includes(row.linktype!) ? { ...found, words: row.npc } : found;
    return { name: row.name!, time: row.time ?? "", line: row.line ?? "", level: count(row.level), info: flat(info), prizes, ...(way ? { way } : {}) };
  });
  const tasks = rowsOf("TBL_DIARY").map((row) => {
    const way = count(row.nid) > 0 ? row.linkType === "3" ? wayOf(TO_MAP, "", row.nid!) : wayOf(row.linkType!, row.nid!, "") : undefined;
    return { id: count(row.id), name: flat(row.name), info: flat(row.info), points: count(row.act), most: count(row.max), place: count(row.pos), ...(way ? { way } : {}) };
  });
  return { activities, tasks };
}
/** The original gives a team of pets a name by chance. Some of its names are broken words and stay out. */
const [NAMES_OF_PEOPLE, SHORTEST, LONGEST, KEPT_NAMES] = ["10", 6, 12, 300];
const teamNames = (): readonly string[] => rowsOf("TBL_NAME_LIB").filter(({ type, name }) => type === NAMES_OF_PEOPLE && /^[\p{L} ]+$/u.test(name!.trim()) && name!.trim().length >= SHORTEST && name!.trim().length <= LONGEST).map(({ name }) => name!.trim()).slice(0, KEPT_NAMES);
/** Of the goddess in the maze. */
const BLESSING = "4140200100255";
/** The pictures of the quests that can be bought back, by the numbers in FindBackPanel.as. */
const BACK = ["4130220000001", "4130220000004", "4130220000012", "4130220000002", "4130220000003", "4130220000006", BLESSING];
export function packDeeds(save: (name: string, data: string) => void, share: (name: string, from: string) => void): void {
  for (const code of BACK) { const path = pathOf(code); const file = path && fileOf(`icon/${path}`); if (file) share(`deed/${code}.png`, file); else console.warn(`No picture for ${code}`); }
  save("data/achievements.json", JSON.stringify(achievements()));
  save("data/daily.json", JSON.stringify(daily(share)));
  save("data/teamNames.json", JSON.stringify(teamNames()));
}
