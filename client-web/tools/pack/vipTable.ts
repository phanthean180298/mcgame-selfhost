/** What VIP gives at each of its nine levels, with the words and pictures of its two windows. The pictures lie in the main program. */
import { join } from "node:path";
import { Library } from "../../../client-demo/tools/original/pictures.ts";
import { readMainMovie } from "../../../client-demo/tools/original/swf.ts";
import type { VipData } from "../../src/game/vip.ts";
import { language, wordsIn, type Save } from "./eventParts.ts";
import { ROOT, rowsOf } from "./names.ts";

const MAIN_MOVIE = "frontend/s/sv/6a41a5ba5c0006ab4e0c1321a2b05027";
const LEVELS = Array.from({ length: 9 }, (_, at) => at + 1);
const PICTURES: Readonly<Record<string, string>> = { card1: "PmPanel_pm1Pic", card2: "PmPanel_pm2Pic", card3: "PmPanel_pm3Pic", rich: "PmInfoPanel_richPic", care: "PmInfoPanel_carePic", power: "PmInfoPanel_powerPic", ...Object.fromEntries(LEVELS.map((level) => [`level${level}`, `PM_ZUAN${level}`])) };
/** A badge that no level has. */
const BADGE = "15";
const RULES = 18;
/** The original shows these amounts as percent in its table. */
const PERCENTS = new Set(["3", "30", "6", "8", "9"]);
const EXPERIENCE = "1";
const plain = (words: string): string => words.replace(/<[^>]*>/g, "").replace(/\\[rn]/g, "").replace(/ {2,}/g, " ").trim();

export function packVip(save: Save): void {
  const main = new Library(readMainMovie(join(ROOT, MAIN_MOVIE)));
  for (const [name, end] of Object.entries(PICTURES)) {
    const id = [...main.names].find(([symbol]) => symbol.endsWith(end))?.[1];
    const drawn = id === undefined ? undefined : main.svg(id);
    if (!drawn) throw new Error(`${end} is not in the main movie`);
    save(`vip/${name}.svg`, drawn.source);
  }
  const rights = rowsOf("TBL_PM_RIGHT").filter(({ id }) => id !== BADGE).toSorted((one, two) => Number(one.sortIndex) - Number(two.sortIndex)).map((row) => {
    const amounts = LEVELS.map((level) => row[`value${level}`] ?? "");
    const isOn = LEVELS.map((level) => Number(row[`vip${level}`]) > 0);
    return { id: Number(row.id), words: plain(row.desc!), short: plain(row.desc2!), kind: Number(row.type), times: Number(row.countConfig?.split("|")[2]) || 0, amounts,
      marks: LEVELS.map((_, at) => (!isOn[at] ? "×" : amounts[at] && row.id !== EXPERIENCE ? `${amounts[at]}${PERCENTS.has(row.id!) ? "%" : ""}` : "√")) };
  });
  save("data/vip.json", JSON.stringify({ rights, rules: wordsIn(language(), "PM_INFO_PANEL")[RULES]! } satisfies VipData));
  console.log(rights.length, "rights of VIP");
}
