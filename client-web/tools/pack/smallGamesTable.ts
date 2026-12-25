/** Pictures and rules of the four games of the festival. */
import { existsSync } from "node:fs";
import type { Named, SmallGamesData } from "../../src/game/smallGames.ts";
import { language, picture, type Save, type Share } from "./eventParts.ts";
import { rulesAt } from "./gameRules.ts";
import { fileOf, pathOf, rowsOf } from "./names.ts";

const UI = 4_130_220_000_000;
const FACE = 4_130_220_000_631;
const FOE = "3060090000015";
const [FIRST_STONE, CUTTER, FIRST_SQUARE, LAST_CREATURE] = [3867, 3875, 3876, 1382];
const has = (code: string | undefined): boolean => { const path = code && pathOf(code); const file = path && fileOf(`icon/${path}`); return Boolean(file && existsSync(file)); };
export function packSmallGames(save: Save, share: Share): void {
  const words = language();
  const items = new Map(rowsOf("TBL_ITEM_TEMPLATE").map((row) => [Number(row.id), row]));
  const item = (id: number): Named => { const row = items.get(id)!; return { name: row.name!, picture: picture(row.iconCode!, share) }; };
  const pets = new Map(rowsOf("TBL_CREATURE").filter(({ id, catchable, iconCode }) => Number(id) <= LAST_CREATURE && Number(catchable) > 0 && has(iconCode)).map((row) => [row.iconCode!, row.name!]));
  const [exp, money, goods, step, start, end] = Array.from({ length: 6 }, (_, at) => item(FIRST_SQUARE + at)) as [Named, Named, Named, Named, Named, Named];
  save("data/smallGames.json", JSON.stringify({
    cards: [201, 202, 203, 204].map((number) => picture(UI + number, share)), chest: picture(UI + 206, share), foe: picture(FOE, share), faces: Array.from({ length: 6 }, (_, at) => picture(FACE + at, share)),
    rules: [18, 19, 20, 21].map((at) => rulesAt(words, "SMALL_GAME_P", at)), pets: [...pets].map(([code, name]) => ({ name, picture: picture(code, share) })),
    stones: Array.from({ length: 8 }, (_, at) => item(FIRST_STONE + at)), cutter: item(CUTTER), squares: { exp, money, goods, step, start, end },
  } satisfies SmallGamesData));
}
