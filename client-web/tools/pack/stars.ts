/** What the star palace and the fairies need from the original: their tables, their pictures and their texts. The figures of the fairies are packed with `pnpm pictures sheet <codes>`. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Library } from "../../../client-demo/tools/original/pictures.ts";
import { readMainMovie } from "../../../client-demo/tools/original/swf.ts";
import type { FairyData } from "../../src/game/fairies.ts";
import type { StarData, StarStep } from "../../src/game/stars.ts";
import { fileOf, pathOf, ROOT, rowsOf } from "./names.ts";

const MAIN_MOVIE = "frontend/s/sv/6a41a5ba5c0006ab4e0c1321a2b05027";
const SKY = "ui/starrySky.jpg";
const SHARED = "com.qeedoo.ui.resource.ResManager_";
/** In the order of the palaces, 1 to 12. */
const PALACES = ["AIRES", "TAURUS", "GEMINI", "CANCER", "LEO", "VIRGO", "LIBRA", "SCORPIO", "SAGITTARIUS", "CAPRICORN", "AQUARIUS", "PISCES"];
const DRAWN: Readonly<Record<string, string>> = {
  back: `${SHARED}IMG_STARS_BACKGROUND`, light: `${SHARED}IMG_STARS_INS_LIGHT`, dark: `${SHARED}IMG_STARS_INS_DARK`,
  level: `${SHARED}IMG_STARS_LEVEL_LIGHT`,
  star: "com.qeedoo.ui.view.comp.StarIcon_iconN", chosen: "com.qeedoo.ui.view.comp.StarIcon_iconC",
  fairy: "com.qeedoo.ui.view.comp.FairySkinCanvas_FAIRY_BACKGROUND", bound: "com.qeedoo.ui.view.comp.FairySkinCanvas_FAIRY_BINDED",
  fairyButton: `${SHARED}FAIRY_PANEL_BUTTON`,
  ...Object.fromEntries(PALACES.map((name, index) => [`palace${index + 1}`, `${SHARED}STAR_BUILDER_${name}`])),
};
/** Kinds of items: what raises the quality of a star, what fairies eat, and their skill books. */
const FLOWER = 551;
const FOOD = [601, 602, 603, 604, 605];
const BOOK = 521;
const itemsOf = (types: readonly number[]): readonly number[] => rowsOf("TBL_ITEM_TEMPLATE").filter(({ type }) => types.includes(Number(type))).map(({ id }) => Number(id));
/** The window "Năng Lượng Tự Nhiên": its sky, its chest, and the twelve elements dark and chosen. */
const ENERGY_SKY = "4130220000011";
const ENERGY_CHEST = "4030200180555";
const ELEMENTS = [87, 88, 86, 79, 78, 84, 77, 83, 80, 81, 82, 85];
const CHOSEN_BEFORE = 12;
const count = (value: string | undefined): number => Number(value) || 0;
const plain = (words: string | undefined): string => (words ?? "").replace(/<[^>]*>/g, "").replace(/\\n|\\r|&#13;/g, "\n").trim();

export function packStars(save: (name: string, words: string) => void, share: (path: string, file: string) => void): void {
  const language = readFileSync(join(ROOT, "docs/client/config/Language.as"), "utf8");
  const predef = readFileSync(join(ROOT, "docs/client/predef/GamePredef.as"), "utf8");
  const read = (name: string, at: number): string => plain(new RegExp(`${name}\\[${at}\\] = "((?:[^"\\\\]|\\\\.)*)"`).exec(language)?.[1]);
  const listed = (name: string): readonly number[] => {
    const all: number[] = [];
    for (const [, at, value] of predef.matchAll(new RegExp(`\\b${name}\\[(\\d+)\\] = (\\d+);`, "g"))) all[Number(at)] = Number(value);
    if (all.length === 0) throw new Error(`${name} is not in GamePredef.as`);
    return all;
  };
  const art = new Library(readMainMovie(join(ROOT, MAIN_MOVIE)));
  for (const [name, symbol] of Object.entries(DRAWN)) {
    const drawing = art.svg(art.names.get(symbol) ?? 0);
    if (!drawing) throw new Error(`${symbol} is not in the main movie`);
    save(`stars/${name}.svg`, drawing.source);
  }
  share("stars/sky.jpg", fileOf(`resource/${SKY}`)!);

  const icon = (name: string, code: string): void => {
    const file = fileOf(`icon/${pathOf(code)}`);
    if (!file) throw new Error(`${code} has no picture`);
    share(`stars/${name}.png`, file);
  };
  icon("energySky", ENERGY_SKY);
  icon("energyChest", ENERGY_CHEST);
  ELEMENTS.forEach((end, index) => { icon(`element${index + 1}`, `40302002000${end}`); icon(`chosen${index + 1}`, `40302002000${end - CHOSEN_BEFORE}`); });

  const steps = PALACES.map((_, index) => rowsOf("TBL_STARS_TEMPLATE").filter(({ type }) => type === String(index + 1)).toSorted((one, two) => count(one.level) - count(two.level))
    .map((row): StarStep => [count(row.id), count(row.addValue), count(row.reqStarLevel), count(row.reqMoney), count(row.reqLevel), count(row.reqSeconds)]));
  const signs = PALACES.map((_, index) => {
    const row = rowsOf("TBL_STARS_TEMPLATE").find(({ type }) => type === String(index + 1))!;
    const picture = pathOf(row.resCode!)!;
    const file = fileOf(`icon/${picture}`);
    if (file) share(`icons/${picture}`, file);
    return { name: row.name!, words: plain(row.description), picture };
  });
  save("data/stars.json", JSON.stringify({ steps, signs, flowers: itemsOf([FLOWER]), guides: [read("STAR_SPEED_UP_PANEL_U", 5), read("TASKSWEEPPANEL_U", 33)] } satisfies StarData));

  const books = rowsOf("TBL_ITEM_TEMPLATE").filter(({ type }) => Number(type) === BOOK).map((row) => [row.id!, count(row.reqLevel)] as const);
  const kinds = Object.fromEntries(rowsOf("TBL_FAIRY_TEMPALTE").map((row) => [row.id!, [row.name!, row.rc!, count(row.cc)] as const]));
  save("data/fairies.json", JSON.stringify({ kinds, food: itemsOf(FOOD), books: Object.fromEntries(books), levels: listed("FAIRY_LEVEL_EXP"), growth: listed("FAIRY_GROW_EXP"), guides: [read("FAIRY_MANAGER_PANEL_U", 88), read("FAIRY_MANAGER_PANEL_U", 107)] } satisfies FairyData));
}
