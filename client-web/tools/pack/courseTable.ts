/** Prizes and goals of the training course, which stand inside its own window (texunkecheng). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LEVELS, type Award, type CourseData } from "../../src/game/course.ts";
import { language, picture, type Save, type Share } from "./eventParts.ts";
import { rulesAt } from "./gameRules.ts";
import { ROOT } from "./names.ts";

const PICTURES = 4_130_220_000_000;
export function packCourse(save: Save, share: Share): void {
  const program = readFileSync(join(ROOT, "docs/client/view/view/compDragable/texunkecheng.as"), "utf8");
  const read = <Shape>(name: string): Shape => JSON.parse(new RegExp(`${name}:Object = (\\{[\\s\\S]*?\\n        \\});`).exec(program)![1]!) as Shape;
  const awards = (name: string): readonly Award[] => { const all = read<Record<string, { i: number; n: number }>>(name); return Array.from({ length: LEVELS }, (_, at) => { const { i, n } = all[at + 1]!; return [i, n]; }); };
  save("data/course.json", JSON.stringify({ rules: rulesAt(language(), "TXKC_PANEL", 7), pictures: { banner: picture(PICTURES + 3333, share), step: picture(PICTURES + 3335, share), special: picture(PICTURES + 3336, share), lock: picture(PICTURES + 3337, share), room: picture(PICTURES + 3339, share) }, free: awards("TXKC_AWARD_MAP"), paid: awards("TXKC_ADVAN_AWARD_MAP"), daily: read("TXKC_Daily_Lang"), weekly: read("TXKC_Weekly_Lang") } satisfies CourseData));
}
