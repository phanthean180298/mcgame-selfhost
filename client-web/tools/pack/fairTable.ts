/** Pictures, rules and race tracks of the eight games of "Đại Tiệc Pháp Thuật". Their pictures lie in the effect files of the games; the ground of the farm lies in the main program. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Library } from "../../../client-demo/tools/original/pictures.ts";
import { readMainMovie, readMovie } from "../../../client-demo/tools/original/swf.ts";
import type { FairData, Lane } from "../../src/game/fair.ts";
import { language, literal, wordsIn, type Save, type Share } from "./eventParts.ts";
import { rulesAt } from "./gameRules.ts";
import { fileOf, original, pathOf, ROOT } from "./names.ts";

const MAIN_MOVIE = "frontend/s/sv/6a41a5ba5c0006ab4e0c1321a2b05027";
const GAMES = ["000466", "000467", "000469", "106013", "106014", "106015"];
const EXPLOSION = "bomb_eff";
const ICONS: Readonly<Record<string, number>> = {
  back: 723, pipes: 433, tapWet: 434, tapDry: 435, gems: 478, faster: 479, slower: 480, up: 481, down: 482, jump: 483, rabbit3: 713, rabbit1: 712, rabbit2: 714, rabbit0: 715,
  shovel: 719, dynamite: 720, stones: 721, cube: 722, horseCover: 724, pipesCover: 725, gemsCover: 726, slideCover: 1129, pairsCover: 1139, cardBack: 1138,
  ...Object.fromEntries(Array.from({ length: 8 }, (_, at) => [`card${at}`, 1130 + at])),
  ...Object.fromEntries(Array.from({ length: 9 }, (_, at) => [`tile${at}`, 1101 + at])), ...Object.fromEntries(Array.from({ length: 9 }, (_, at) => [`tileLit${at}`, 1110 + at])),
};
const UI = 4_130_220_000_000;
const GROUND: Readonly<Record<string, string>> = { soil: "huangdi1_824549518", reached: "huangdi2_824549887", carrot: "tuohuang1_326648371", rock: "yanshi1_783495454", rockLit: "yanshi2_783495453" };
const TRACKS = 10;

export function packFair(save: Save, share: Share): void {
  for (const game of GAMES) {
    const art = new Library(readMovie(original(`resource/effect/EFF_PLAYER_${game}.swf`)!));
    for (const [name, id] of art.names) {
      const frames = art.frames(id);
      for (let frame = 1; frame <= frames; frame += 1) {
        const drawn = art.svg(id, frame);
        if (drawn) save(`fair/${name}${frames > 1 ? `-${frame}` : ""}.svg`, drawn.source);
        else if (name !== EXPLOSION) throw new Error(`${name} of ${game} has no picture`);
      }
    }
  }
  const main = new Library(readMainMovie(join(ROOT, MAIN_MOVIE)));
  for (const [name, end] of Object.entries(GROUND)) {
    const id = [...main.names].find(([symbol]) => symbol.endsWith(end))?.[1];
    const drawn = id === undefined ? undefined : main.svg(id);
    if (!drawn) throw new Error(`${end} is not in the main movie`);
    save(`fair/${name}.svg`, drawn.source);
  }
  for (const [name, number] of Object.entries(ICONS)) {
    const path = pathOf(String(UI + number));
    const file = path && fileOf(`icon/${path}`);
    if (!file) throw new Error(`${name} has no picture`);
    share(`fair/${name}.png`, file);
  }
  const words = language();
  const panel = readFileSync(join(ROOT, "docs/client/view/view/compDragable/AnniversaryPanel.as"), "utf8");
  const race = readFileSync(join(ROOT, "docs/client/view/view/compDragable/HorseRace.as"), "utf8").replace(/public static const|private static const|private var|public var/g, "const");
  const prizes = /AnniScoreAwardConfig:Array = (\[\[.*?\]\]);/.exec(panel)?.[1];
  const tabs = /ANNIVERSARY_LANG\[2\] = (\[.*?\]);/.exec(words)?.[1];
  if (!prizes || !tabs) throw new Error("The ranks of the fair are not in the program");
  save("data/fair.json", JSON.stringify({
    tabs: JSON.parse(tabs) as string[], prizes: JSON.parse(prizes) as number[][],
    tracks: Array.from({ length: TRACKS }, (_, at) => Object.values(literal<Record<string, Lane>>(race, `HORSE_RACE_MAP_TYPE${at + 1}`))),
    rules: { gems: rulesAt(words, "SUMMER_GAME_PANEL", 19), pipes: rulesAt(words, "SUMMER_GAME_PANEL", 28), horse: rulesAt(words, "SUMMER_GAME_PANEL", 39), pairs: wordsIn(words, "SUMMER_GAME_PANEL")[72]!, slide: wordsIn(words, "SUMMER_GAME_PANEL")[75]!, farm: rulesAt(words, "ANNIVERSARY_LANG", 22), stones: rulesAt(words, "ANNIVERSARY_LANG", 23), cube: rulesAt(words, "ANNIVERSARY_LANG", 24) },
  } satisfies FairData));
}
