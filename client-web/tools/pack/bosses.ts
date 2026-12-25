/** The bosses of the handbook. How often each can be fought is what the server allows (internal/domain/activity/boss_config.go), because the program of the original still has older numbers. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Boss } from "../../src/game/bosses.ts";
import { ROOT, rowsOf } from "./names.ts";

const HOUR = 3_600_000;
const idsIn = (words: string | undefined): readonly string[] => words?.match(/\d+/g) ?? [];

export function bossesOf(): readonly Boss[] {
  const rules = readFileSync(join(ROOT, "internal/domain/activity/boss_config.go"), "utf8");
  const listed = (name: string): readonly string[] => idsIn(new RegExp(`${name} :?= \\[\\]int\\{([^}]*)\\}`).exec(rules)?.[1]);
  const rest = Number(/superBossRest = (\d+) \* time\.Hour/.exec(rules)?.[1]) * HOUR;
  const panel = readFileSync(join(ROOT, "docs/client/view/view/compDragable/BossDailyPanel.as"), "utf8");
  const awards = new Map([...panel.matchAll(/"(\d{4})":\{[^}]*?"award":"([^"]*)"/g)].map(([, id, words]) => [id!, words!.replace(/\s*\\n\s*/, " ").replace(/\s*\\n\s*/g, ", ")]));
  const people = new Map(rowsOf("TBL_NPC").map((row) => [row.id!, row]));
  const groups = [...rules.matchAll(/^\ttype1Normal(\d) := /gm)].map(([, times]) => ({ ids: listed(`type1Normal${times}`), times: Number(times), rest: 0 }));
  const all = [...groups, { ids: listed("super"), times: 0, rest }].flatMap(({ ids, times, rest }) => ids.map((id): Boss => {
    const row = people.get(id);
    const award = awards.get(id);
    if (!row || !award || (times === 0 && !(rest > 0))) throw new Error(`Boss ${id} is not complete.`);
    return { id: Number(id), name: row.name!.trim(), level: Number(row.lv), look: row.resCode!, hue: Number(row.colorCode) || 0, times, rest, award };
  }));
  return all.toSorted((one, two) => one.id - two.id);
}
