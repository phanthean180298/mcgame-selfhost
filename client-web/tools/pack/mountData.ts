/** What the mount page needs from the original's tables: the levels, the ranks, the forms with their pictures, and the guide texts. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { MountData, MountNumbers } from "../../src/game/mount.ts";
import { fileOf, pathOf, ROOT, rowsOf, type Row } from "./names.ts";

const [LEVEL, RANK] = ["1", "2"];
/** The rules of the maze stand by mistake at the end of the rules of the ranks. */
const STRAY = /4\.Không thể mở túi[\s\S]*$/;
const NAMES = ["life", "phyAttack", "magAttack", "phyDefense", "magDefense", "debuff"] as const;
const count = (value: string | undefined): number => Number(value) || 0;
const numbersIn = (row: Row, kind: "Basic" | "Per"): MountNumbers => NAMES.map((name) => count(row[`${name}${kind}`]));

export function packMountData(save: (name: string, words: string) => void, share: (path: string, file: string) => void): void {
  const words = readFileSync(join(ROOT, "docs/client/config/Language.as"), "utf8");
  const read = (at: number): string => ([...words.matchAll(new RegExp(`MOUNTPANEL_U\\[${at}\\] = "((?:[^"\\\\]|\\\\.)*)"`, "g"))].at(-1)?.[1] ?? "").replace(/<[^>]*>/g, "").replace(/\\n/g, "\n").trim();
  const inOrder = (kind: string): readonly Row[] => rowsOf("TBL_MOUNT").filter(({ type }) => type === kind).sort((one, two) => count(one.level) - count(two.level));
  const forms = rowsOf("TBL_MOUNT_DRESS").map((row) => {
    const path = pathOf(row.iconCode!)!;
    const file = fileOf(`icon/${path}`);
    if (file) share(`icons/${path}`, file);
    return [row.id!, { name: (row.name ?? "").trim(), picture: path, look: row.resCode!, gold: count(row.gold), whole: numbersIn(row, "Basic"), part: numbersIn(row, "Per") }] as const;
  });
  save("data/mounts.json", JSON.stringify({
    levels: inOrder(LEVEL).map((row) => ({ exp: count(row.exp), whole: numbersIn(row, "Basic") })),
    ranks: inOrder(RANK).map((row) => ({ form: count(row.dressId), chance: count(row.exp), bottles: count(row.itemNum), most: count(row.mountLevLimit), part: numbersIn(row, "Per") })),
    forms: Object.fromEntries(forms), guides: [read(48), read(49).replace(STRAY, ""), read(72)],
  } satisfies MountData));
}
