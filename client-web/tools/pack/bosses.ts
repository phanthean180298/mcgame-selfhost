/** The bosses of the handbook. Which they are is read from the server (internal/domain/activity/boss_config.go); how often they can be fought comes with its answer. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Boss } from "../../src/game/bosses.ts";
import { ROOT, rowsOf } from "./names.ts";

const idsIn = (words: string | undefined): readonly string[] => words?.match(/\d+/g) ?? [];

export function bossesOf(): readonly Boss[] {
  const rules = readFileSync(join(ROOT, "internal/domain/activity/boss_config.go"), "utf8");
  const listed = (name: string): readonly string[] => idsIn(new RegExp(`${name} = \\[\\]int\\{([^}]*)\\}`).exec(rules)?.[1]);
  const panel = readFileSync(join(ROOT, "docs/client/view/view/compDragable/BossDailyPanel.as"), "utf8");
  const awards = new Map([...panel.matchAll(/"(\d{4})":\{[^}]*?"award":"([^"]*)"/g)].map(([, id, words]) => [id!, words!.replace(/\s*\\n\s*/, " ").replace(/\s*\\n\s*/g, ", ")]));
  const people = new Map(rowsOf("TBL_NPC").map((row) => [row.id!, row]));
  const all = [{ ids: listed("commonBosses"), strong: false }, { ids: listed("superBosses"), strong: true }].flatMap(({ ids, strong }) => ids.map((id): Boss => {
    const row = people.get(id);
    const award = awards.get(id);
    if (!row || !award) throw new Error(`Boss ${id} is not complete.`);
    return { id: Number(id), name: row.name!.trim(), level: Number(row.lv), look: row.resCode!, hue: Number(row.colorCode) || 0, strong, award };
  }));
  if (all.length === 0) throw new Error("No bosses in boss_config.go.");
  return all.toSorted((one, two) => one.id - two.id);
}
