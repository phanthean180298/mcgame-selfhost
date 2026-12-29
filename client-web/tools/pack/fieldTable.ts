/** Tables and pictures of the events that are played on a map: places, creatures, words, signs over heads and explosions. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { TripleData } from "../../src/game/triple.ts";
import type { PlazaData } from "../../src/game/plaza.ts";
import type { TulaData } from "../../src/game/tula.ts";
import type { Kinds } from "../../src/game/field.ts";
import { Library } from "../../../client-demo/tools/original/pictures.ts";
import { readMainMovie, readMovie } from "../../../client-demo/tools/original/swf.ts";
import { language, literal, picture, wordsIn, type Save, type Share } from "./eventParts.ts";
import { original, ROOT, rowsOf } from "./names.ts";

interface Spot { readonly x: number; readonly y: number }
const TRIPLE_KINDS = [2319, 2324] as const;
/** Pictures that the program carries inside itself, with the signs of the kinds one to six in this order. */
const SIGNS = { program: "ResManager_TRIPLE_TOWN_ICON_STATE", names: ["zhadan", "cheng2", "fangxiang1", "fangxiang4", "fangxiang3", "fangxiang2"] };
const EMBEDDED = 87;
const BOMB_FRAMES = 5;
const [FIRST_COMBO, COMBOS, COMBO_FULL] = [43, 20, 10];

export function kindsOf(first: number, last: number): Kinds {
  return Object.fromEntries(rowsOf("TBL_NPC").filter(({ id }) => Number(id) >= first && Number(id) <= last).map((row) => [row.id!, { name: row.name!.trim(), look: row.resCode! }]));
}
export const panelOf = (name: string): string => readFileSync(join(ROOT, `docs/client/view/view/compDragable/${name}.as`), "utf8");

export function packFields(save: Save, share: Share): void {
  packTula(save, share);
  packPlaza(save, share);
  const [panel, words] = [panelOf("TripleTownPanel"), language()];
  const places = (name: string): TripleData["inside"] => Object.values(literal<Record<string, readonly Spot[]>>(panel, name)).map((row) => row.map(({ x, y }) => [x, y] as const));
  save("data/triple.json", JSON.stringify({
    inside: places("INST_DICT"), sides: { 1: places("TOP_DICT"), 5: places("BOTTOM_DICT"), 3: places("LEFT_DICT"), 7: places("RIGHT_DICT") },
    kinds: kindsOf(...TRIPLE_KINDS), rules: wordsIn(words, "TRIPLE_TOWN_PANEL", [3])[3]!,
  } satisfies TripleData));
  packSigns(save);
  const bomb = libraryOf("resource/effect/EFF_PLAYER_101005.swf");
  for (let frame = 1; frame <= BOMB_FRAMES; frame += 1) save(`field/bomb-${frame}.svg`, bomb.svg(bomb.names.get("bomb")!, frame)!.source);
  for (let step = 0; step < COMBOS; step += 1) {
    const combo = libraryOf(`resource/creature/NPC_FUNC_4000${FIRST_COMBO + step}.swf`);
    save(`field/combo-${step + 1}.svg`, combo.svg(combo.names.get("comboX")!, COMBO_FULL)!.source);
  }
  console.log("events on maps");
}
const libraryOf = (path: string): Library => new Library(readMovie(original(path)!));
function packSigns(save: Save): void {
  const movie = readMainMovie(join(ROOT, "frontend/s/sv/6a41a5ba5c0006ab4e0c1321a2b05027"));
  const id = [...new Library(movie).names].find(([name]) => name.endsWith(SIGNS.program))?.[1];
  const tag = movie.tags.find(({ code, body }) => code === EMBEDDED && body.readUInt16LE(0) === id);
  if (!tag) throw new Error(`${SIGNS.program} is not in the program`);
  const art = new Library(readMovie(tag.body.subarray(6)));
  SIGNS.names.forEach((name, index) => save(`field/sign-${index + 1}.svg`, art.svg([...art.names].find(([known]) => known.endsWith(name))![1], 1)!.source));
}
/** Lists of the program that hold numbers and small sums. */
function numbersIn<Shape>(source: string, name: string): Shape {
  const found = new RegExp(`\\b${name}:(?:Array|Object) = ([\\[{][\\s\\S]*?[\\]}]);`).exec(source)?.[1];
  if (!found) throw new Error(`${name} is not in the window`);
  return JSON.parse(found.replace(/\b0x[0-9A-F]+\b/gi, (hex) => String(Number(hex))).replace(/\((-?\d+) \+ (\d+)\)/g, (_, one, two) => String(Number(one) + Number(two)))) as Shape;
}
/** Rules of a game, which the program puts together from many parts. */
const rulesIn = (name: string): string => [...new RegExp(`${name} = (.*);`).exec(language())![1]!.matchAll(/"([^"]*)"/g)].map(([, part]) => part).join("").replaceAll("\\n", "\n").replace(/\n +/g, "\n");
const TULA_KINDS = [2145, 2162] as const;
const TULA_PICTURES = [4130220000394, 4130220000396, 4130220000395];
const tulaFights = (): Readonly<Record<string, string>> => Object.fromEntries(Object.entries(numbersIn<Record<string, readonly [number, number]>>(panelOf("DotaPanel"), "resCodeConfig")).map(([kind, [, look]]) => [kind, String(look)]));
/** Looks that no table of people names. */
export const fieldLooks = (): readonly string[] => Object.values(tulaFights());

export function packTula(save: Save, share: Share): void {
  const panel = panelOf("DotaPanel");
  const sides = (name: string): Readonly<Record<string, readonly (readonly [number, number])[]>> => ({ 1: numbersIn(panel, `pointsA${name}`), 2: numbersIn(panel, `pointsB${name}`) });
  const rules = rulesIn("DOTA_PANEL\\[36\\]").replace("分", "");
  const [battle, rank, gifts] = TULA_PICTURES.map((code) => picture(code, share));
  save("data/tula.json", JSON.stringify({ kinds: kindsOf(...TULA_KINDS), soldiers: sides(""), towers: sides("_tower"), centers: sides("_center"), grounds: sides("_recover"), fighting: tulaFights(), rules, pictures: [battle!, rank!, gifts!] } satisfies TulaData));
}
const PLAZA_KINDS = [2092, 2097] as const;
const PLAZA_PICTURE = 4130220000390;
export function packPlaza(save: Save, share: Share): void {
  save("data/plaza.json", JSON.stringify({ points: numbersIn(panelOf("HulaPanel"), "MOVE_POINT"), kinds: kindsOf(...PLAZA_KINDS), rules: rulesIn("HULA_PANEL\\[2\\]"), picture: picture(PLAZA_PICTURE, share)! } satisfies PlazaData));
}
