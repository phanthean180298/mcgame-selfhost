/** Cooking and medicine: the recipes, what they need, and the calls. The server decides; the rules here only choose what is offered. */
import type { Value } from "../net/channel.ts";
import { numberOf } from "./hero.ts";
import type { Dict } from "./battle.ts";
import type { Owned, Things } from "./items.ts";
import { bagOf, type Need } from "./workshop.ts";

/** What a recipe makes, and what may come beside it (0 for nothing). */
export type Dish = readonly [skill: number, name: string, level: number, makes: number, beside: number, needs: readonly Need[]];
export interface Craftsman { readonly name: string; readonly call: string; readonly type: number; /** The number of the first level of the skill; the others follow it. */ readonly first: number; readonly practice: string }
export const COOK: Craftsman = { name: "Nấu ăn", call: "newCook", type: 17, first: 4976, practice: "cookDex" };
export const DOCTOR: Craftsman = { name: "Chế thuốc", call: "newMedicine", type: 18, first: 4986, practice: "medicineDex" };
export interface LifeBook { readonly cook: readonly Dish[]; readonly medicine: readonly Dish[] }
/** Higher recipes have no materials in the data, and the original does not list them. */
export const TOP_LEVEL = 7;
const LEVELS = 10;

type Learned = readonly { readonly id: number }[];
/** 0 for who has not learned it. */
export const craftLevel = ({ first }: Craftsman, learned: Learned): number => Math.max(0, ...learned.filter(({ id }) => id >= first && id < first + LEVELS).map(({ id }) => id - first + 1));
export const practiceOf = ({ practice }: Craftsman, self: Dict): number => numberOf(self, practice);
export const knows = ([skill]: Dish, learned: Learned): boolean => learned.some(({ id }) => id === skill);
export const dishesOf = (all: readonly Dish[], level: number, onlyKnown: boolean, learned: Learned): readonly Dish[] => all.filter((dish) => dish[2] === level && (!onlyKnown || knows(dish, learned)));

export const fitsNeed = ([template, count]: Need) => (thing: Owned): boolean => thing.template === template && thing.count >= count;
/** One pile for every need. One locked pile locks what is made, so the free piles are only taken when none has to be locked. */
export function pilesFor(needs: readonly Need[], things: Things): readonly (Owned | undefined)[] {
  const choices = needs.map((need) => bagOf(things, fitsNeed(need)));
  const free = choices.map((list) => list.find(({ bound }) => !bound));
  if (free.every((one) => one !== undefined)) return free;
  return choices.map((list) => list.find(({ bound }) => bound) ?? list[0]);
}

export interface Maker { askFor(news: string, call: string, ...args: readonly Value[]): Promise<Dict> }
/** A refusal and a success are both answered with nothing useful, but only a success raises the practice. */
export async function makeDish(session: Maker, { call, type }: Craftsman, [skill]: Dish, piles: readonly Owned[]): Promise<void> {
  await session.askFor("onUpdateLifeDex", call, Object.fromEntries(piles.map(({ id }, index) => [String(index + 1), id])), skill, type);
}
