/** "Ấn Chương": five medals help the battle pet and five the character. Five that belong together wake an engraving by themselves. Medals of the bag are raised with experience, or broken up into it. */
import type { Value } from "../net/channel.ts";
import { dict, type Dict } from "./battle.ts";

export type MedalRow = readonly [name: string, icon: string, level: number, words: string, quality: number, place: number, heroLevel: number, worth: number, price: number, family: number, gives: string, amount: number, sign: "%" | "", joins: readonly number[]];
export interface MedalData { readonly rows: Readonly<Record<string, MedalRow>>; readonly guides: { readonly play: string; readonly pet: string; readonly hero: string; readonly breakUp: string; readonly raise: string } }
export interface Medal { readonly kind: number; readonly count: number }
/** Worn medals and the bag share one table of places, as on the server. */
export interface Medals { readonly exp: number; readonly places: ReadonlyMap<number, Medal>; readonly pet: number; readonly hero: number }

export const PET = 1000;
export const HERO = 2000;
export const WORN = 5;
export const MOST_LEVEL = 10;
/** The original shows this many places of the bag. */
export const SHOWN = 320;
const BAG_PLACES = 600;
/** Medals of this worth cannot be broken up. */
export const RARE = 4;
export const ASKS_FROM = 2;

export const isInBag = (place: number): boolean => place > 0 && place <= BAG_PLACES;
function medalOf(value: Value | undefined): Medal | undefined {
  const { t, n } = dict(value);
  const [kind, count] = [Number(t), Number(n)];
  return kind > 0 && count > 0 ? { kind, count } : undefined;
}
const medalsIn = (value: Value | undefined): readonly (readonly [number, Medal])[] =>
  Object.entries(dict(value)).flatMap(([key, one]) => { const medal = medalOf(one); return medal && Number(key) > 0 ? [[Number(key), medal] as const] : []; });

export const medalsOf = (answer: Dict): Medals => ({
  exp: Number(answer.medalExp) || 0, places: new Map(medalsIn(answer.medalBag)), pet: Number(dict(answer.petBuff).t) || 0, hero: Number(dict(answer.charBuff).t) || 0,
});
/** News after one work: a place that is empty now, changed worn places, changed places of the bag. */
export function withNews(all: Medals, news: Dict): Medals {
  const places = new Map([...all.places].filter(([place]) => place !== Number(news.del)));
  for (const [place, medal] of [...medalsIn(news.pa), ...medalsIn(news.ba)]) places.set(place, medal);
  const numberIn = (key: string, old: number): number => (key in news ? Number(news[key]) || 0 : old);
  return { exp: numberIn("medalExp", all.exp), places, pet: numberIn("petJoinTid", all.pet), hero: numberIn("joinTid", all.hero) };
}
/** A medal that was won while the window is known. */
export function withWon(all: Medals, news: Dict): Medals {
  const [place, medal] = [Number(news.i), medalOf(news)];
  return place > 0 && medal ? { ...all, places: new Map([...all.places, [place, medal]]) } : all;
}
/** The arranged bag comes with every place. */
export const arranged = (all: Medals, answer: Dict): Medals => (Object.keys(answer).length === 0 ? all : { ...all, places: new Map(medalsIn(answer)) });

export function freePlace(all: Medals): number {
  for (let place = 1; place <= BAG_PLACES; place++) if (!all.places.has(place)) return place;
  return 0;
}
export const nextOf = ({ rows }: MedalData, kind: number): MedalRow | undefined => {
  const now = rows[kind];
  return now && now[9] > 0 ? Object.values(rows).find((row) => row[9] === now[9] && row[2] === now[2] + 1) : undefined;
};
export const givenBy = ([, , , , , , , , , , gives, amount, sign]: MedalRow): string => `${gives} +${amount / 100}${sign}`;
/** The engravings of the same level a medal can help to wake. */
export function engravingsWith({ rows }: MedalData, [, , level, , , place, , , , family]: MedalRow): readonly string[] {
  const side = place < HERO ? PET : HERO;
  return Object.values(rows).filter((row) => row[5] === side + WORN + 1 && row[2] === level && row[13].includes(family)).map(([name]) => name);
}
