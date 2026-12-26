/** The steps of redrawing a map, in order. See SKILL.md. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { closeUp } from "./closeup.ts";
import { cutSheets, dressTwin } from "./cut.ts";
import { drawAll } from "./draw.ts";
import { listFigures, makePoses } from "./figures.ts";
import { cutCovers, cutTiles, joinTiles, lightenGround } from "./ground.ts";
import { compareFigure, cutPortrait, packFigures } from "./pack.ts";
import { workOf } from "./shared.ts";
import { viewMap } from "./view.ts";

const USE = `run.mjs <map> <step>
  list                                     figures of the map: drawn, twin, new, invisible
  poses [code...]                          pose sheets and draft prompts for the new ones
  tiles                                    tiles of the ground, and their prompt
  draw <name>=<style picture>...           draws with ChatGPT; needs the owner's yes for this map
  closeup <name>...                        old and new side by side, large and at the size in the game
  cut [name...]                            drawn pose sheets into the boxes of the original
  twin <source> <folder> <twin> [16:15...] a figure with the same outline takes the new drawing
  pack [code...]                           sheets no heavier than the old ones
  compare <code>                           old and new: all actions, all colours
  portrait <code> <icon code> [middle top side]
  join | covers | light                    the ground: join, cut what hides people, make it light
  view <x,y>... [--phone] [--draft]        look at the map in the real client; --draft before it is put in
  --self after poses or tiles              stand-ins from the old pictures, to try the steps without drawing`;
const prompt = (name: string): string => readFileSync(new URL(`../prompts/${name}.txt`, import.meta.url), "utf8");

export async function run([map, step, ...rest]: readonly string[], createServer: any): Promise<void> {
  if (!/^\d+$/.test(map ?? "")) return console.log(USE);
  const work = workOf(Number(map));
  const self = rest.includes("--self");
  const words = rest.filter((word) => !word.startsWith("--"));
  switch (step) {
    case "list": return listFigures(work);
    case "poses": return makePoses(work, prompt("poses"), words, self);
    case "tiles": {
      if (!existsSync(work.at("loi", "o.txt"))) writeFileSync(work.at("loi", "o.txt"), prompt("tile"));
      return cutTiles(work, self);
    }
    case "draw": return drawAll(work, words);
    case "closeup": return closeUp(work, words);
    case "cut": return cutSheets(work, words);
    case "twin": return dressTwin(work, words[0]!, words[1]!, words[2]!, words.slice(3));
    case "pack": return packFigures(work, words);
    case "compare": return compareFigure(work, words[0]!);
    case "portrait": return cutPortrait(work, words[0]!, words[1]!, words.slice(2).map(Number));
    case "join": return joinTiles(work);
    case "covers": return cutCovers(work);
    case "light": return lightenGround(work);
    case "view": return viewMap(createServer, work, words.map((word) => word.split(",").map(Number)), rest.includes("--phone"), rest.includes("--draft"));
    default: console.log(USE);
  }
}
