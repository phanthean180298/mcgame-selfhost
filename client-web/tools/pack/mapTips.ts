/** What the original tells about a map under the mouse (TipMap.as): its level, whether it is safe, its words, and the monsters that roam it with their levels there. Bosses are left out, as in the original. */
import type { MapTips, Roamer } from "../../src/game/mapTips.ts";
import { rowsOf } from "./names.ts";

export function packMapTips(save: (path: string, content: string) => void): void {
  const kinds = new Map(rowsOf("TBL_CREATURE").map((row) => [row.id!, row]));
  const all = new Map<string, Map<string, Roamer>>();
  for (const { mid, cid, level, bossFlag } of rowsOf("TBL_MAP_CREATURE").toSorted((one, two) => Number(one.id) - Number(two.id))) {
    const kind = kinds.get(cid!);
    if (Number(bossFlag) !== 0 || !kind) continue;
    const here = all.get(mid!) ?? new Map<string, Roamer>();
    const known = here.get(cid!);
    here.set(cid!, { name: kind.name!.trim(), look: kind.iconCode!, from: Math.min(known?.from ?? Infinity, Number(level)), to: Math.max(known?.to ?? 0, Number(level)) });
    all.set(mid!, here);
  }
  const tips: MapTips = Object.fromEntries(rowsOf("TBL_MAP").map((row) => {
    const isSafe = Number(row.safeFlag) > 0;
    return [row.id!, { level: Number(row.level), safe: isSafe, info: (row.info ?? "").trim(), roamers: isSafe ? [] : [...(all.get(row.id!)?.values() ?? [])] }];
  }));
  save("data/mapTips.json", JSON.stringify(tips));
}
