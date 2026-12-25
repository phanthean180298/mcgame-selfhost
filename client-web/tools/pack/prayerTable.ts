/** Tables and pictures of the eight magic circles. A picture has three parts: the star, the water that rises in it and the rings on top. */
import type { PrayerData } from "../../src/game/prayers.ts";
import { Library } from "../../../client-demo/tools/original/pictures.ts";
import { readMovie } from "../../../client-demo/tools/original/swf.ts";
import { language, predef, wordsIn, type Save } from "./eventParts.ts";
import { original } from "./names.ts";

const FILES = ["038", "036", "034", "037", "035", "093", "094", "039"];
const [NAMES, GIVES] = [[7, 21, 19, 23, 35, 36, 27, 25], [10, 22, 20, 24, 37, 38, 39, 40]];
const PARTS = { star: 1, water: 26, rings: 30 };
const RULES = 31;

export function packPrayers(save: Save): void {
  const [program, words] = [predef(), language()];
  const texts = wordsIn(words, "MAGIC_ARRAY_PANEL_U");
  const table = (name: string): readonly number[] => { const all: number[] = []; for (const [, at, value] of program.matchAll(new RegExp(`PLAYER_PARBUFF_LEVEL_${name}\\[(\\d+)\\] = (\\d+)`, "g"))) all[Number(at)] = Number(value); return all; };
  const rules = [...new RegExp(`MAGIC_ARRAY_PANEL_U\\[${RULES}\\] = (.*);`).exec(words)![1]!.matchAll(/"([^"]*)"/g)].map(([, part]) => part).join("").replaceAll("\\n", "\n");
  save("data/prayers.json", JSON.stringify({
    names: NAMES.map((at) => texts[at]!.replace(/\s*cấp\s*\{level\}/, "")), gives: GIVES.map((at) => texts[at]!), ranks: wordsIn(words, "PLAYER_RELEVEL_TITLE_U"), rules,
    exp: table("EXP"), limits: table("LIMIT"), defence: table("DEF_EFFECT"), power: table("ATK_EFFECT"),
  } satisfies PrayerData));
  FILES.forEach((number, index) => {
    const art = new Library(readMovie(original(`resource/creature/NPC_FUNC_400${number}.swf`)!));
    for (const [part, id] of Object.entries(PARTS)) save(`prayers/${part}-${index + 1}.svg`, art.svg(id, 1)!.source);
  });
  console.log(FILES.length, "magic circles");
}
