/** The pet guard: one holy beast in the middle, four war beasts around it, and five guards for every war beast. The numbers are worked out as in the original. */
import type { Dict } from "./battle.ts";
import { numberOf } from "./hero.ts";
import { idOf, looksOf, type Pet } from "./pets.ts";
import { isDivine, rankOf } from "./petTraining.ts";
import type { Session } from "./session.ts";

export type GuardRow = readonly [tokens: number, gold: number, props: readonly (readonly [prop: number, amount: number])[]];
export interface GuardData { readonly rows: Readonly<Record<string, GuardRow>>; readonly pictures: readonly string[]; readonly guides: readonly string[] }
/** Levels by beast, and the pet of every place. The guards of beast 2 stand at 21 to 25. */
export interface Guard { readonly levels: readonly number[]; readonly pets: ReadonlyMap<number, number> }

export const BEASTS = ["Thánh Anh Thú", "Chiến Thú-Xích Đảm", "Chiến Thú-Trung Thành", "Chiến Thú-Anh Dũng", "Chiến Thú-Vô Úy"] as const;
export const HOLY = 0;
export const GUARDS = 5;
export const MOST_LEVEL = 30;
const MOST_HOLY = 5;
const LEAST_CARRIED = 50;
const MOST_SAME = 3;
const SCALE = 10000;
/** The original writes every number of the guard with this many places after the point. */
const PLACES = 4;
/** What a guard, and a pet on a war beast, adds in percent by its colour. */
export const GUARD_ADDS = [0.0016, 0.08, 0.4, 2, 10] as const;
const STANDING_ADDS = [1, 2, 3, 4, 5] as const;
/** The holy beast by level: tokens and gold for the next one, and its percent. */
const HOLY_LEVELS = [[0, 0, 0], [75, 7500, 0], [150, 15000, 3], [250, 25000, 8], [380, 38000, 15], [0, 0, 25]] as const;
/** Shares of the damage at the end are told in percent. */
const SHARES = new Set([59, 60, 62, 63]);
const NAMES: Readonly<Record<number, string>> = {
  1: "HP", 4: "Công VL", 5: "Công MP", 6: "Phòng VL", 7: "Phòng MP", 11: "Tốc", 13: "Bạo", 14: "XPN", 31: "Kháng Bạo", 59: "Giảm STVL Cuối", 60: "Giảm STMP Cuối", 61: "Kháng XPN", 62: "Tăng STVL Cuối", 63: "Tăng STMP Cuối", 71: "SThương Bạo", 72: "Phá Kích",
};

/** The highest the original names for every number of the holy beast. */
const HIGHEST: Readonly<Record<number, string>> = {
  1: "84036.0938", 4: "21036.0938", 5: "16838.7188", 6: "58836.0938", 7: "58836.0938", 11: "12600", 13: "21.0656", 14: "8.4656", 31: "21.0656", 59: "11.8125%", 60: "11.8125%", 61: "8.4656", 62: "11.8125%", 63: "11.8125%", 71: "0.5316", 72: "25.0031",
};

export function guardOf(answer: Dict): Guard {
  const [levels, pets] = [(answer.lvData ?? {}) as Dict, (answer.petData ?? {}) as Dict];
  return { levels: BEASTS.map((_, beast) => Math.max(1, Number(levels[beast] ?? 1))), pets: new Map(Object.entries(pets).map(([place, id]) => [Number(place), Number(id ?? 0)] as const).filter(([, id]) => id > 0)) };
}
export const guardPlaces = (beast: number): readonly number[] => Array.from({ length: GUARDS }, (_, index) => beast * 10 + index + 1);
export const canGuard = (pet: Pet): boolean => isDivine(pet) && numberOf(looksOf(pet), "useLv") >= LEAST_CARRIED;

/** The pets that may go to a place: each stands only once, and a beast takes three guards of a kind at most. */
export function guardsFor(place: number, guard: Guard, all: readonly Pet[]): readonly Pet[] {
  const standing = new Set(guard.pets.values());
  const beside = place > GUARDS ? guardPlaces(Math.floor(place / 10)).filter((other) => other !== place).map((other) => guard.pets.get(other)) : [];
  const same = (pet: Pet): number => all.filter((one) => beside.includes(idOf(one)) && numberOf(one, "tid") === numberOf(pet, "tid")).length;
  return all.filter((pet) => canGuard(pet) && !standing.has(idOf(pet)) && same(pet) < MOST_SAME);
}
export interface Price { readonly tokens: number; readonly gold: number }
export function priceOf(beast: number, level: number, { rows }: GuardData): Price | undefined {
  if (level >= (beast === HOLY ? MOST_HOLY : MOST_LEVEL)) return undefined;
  const [tokens, gold] = beast === HOLY ? HOLY_LEVELS[level]! : rows[`${beast}-${level}`] ?? [0, 0];
  return { tokens, gold };
}
export const holyPercent = (level: number): number => HOLY_LEVELS[Math.min(level, MOST_HOLY)]![2];

export interface Gain { readonly name: string; readonly amount: string; readonly most: string }
const amountOf = (prop: number, amount: number): string => (SHARES.has(prop) ? `${(amount * 100).toFixed(PLACES)}%` : amount.toFixed(PLACES));
/** What the pet on a beast gets. The holy beast gets the numbers of all four, and more of them. */
export function gainsOf(beast: number, guard: Guard, pets: ReadonlyMap<number, Pet>, data: GuardData): readonly Gain[] {
  const colour = (place: number): number | undefined => { const pet = pets.get(guard.pets.get(place) ?? 0); return pet && canGuard(pet) ? rankOf(pet) : undefined; };
  return (beast === HOLY ? [1, 2, 3, 4] : [beast]).flatMap((one) => {
    const guards = guardPlaces(one).reduce((sum, place) => { const rank = colour(place); return rank === undefined ? sum : sum + GUARD_ADDS[rank]!; }, 0);
    const standing = colour(one);
    const holy = beast === HOLY ? (1 + holyPercent(guard.levels[HOLY]!) / 100) * (1 + (standing === undefined ? 0 : STANDING_ADDS[standing]!) / 100) : 1;
    return (data.rows[`${one}-${Math.min(guard.levels[one]!, MOST_LEVEL)}`]?.[2] ?? []).map(([prop, amount]) => ({ name: NAMES[prop] ?? `Thuộc tính ${prop}`, amount: amountOf(prop, (amount / SCALE) * (1 + guards / 100) * holy), most: HIGHEST[prop] ?? "" }));
  });
}

export const readGuard = async (session: Session): Promise<Guard> => guardOf(await session.ask("getPetGuardData"));
export const placeGuard = async (session: Session, pet: number, place: number): Promise<Guard> => guardOf(await session.ask("movePetToPetGuardSid", pet, place));
export const removeGuard = async (session: Session, place: number): Promise<Guard> => guardOf(await session.ask("putDownPet", place));
const [BY_GOLD, BY_TOKENS] = [1, 2] as const;
export const raiseBeast = async (session: Session, beast: number, byGold: boolean): Promise<Guard> => guardOf(await session.ask("upGuardSid", beast, byGold ? BY_GOLD : BY_TOKENS));
