/** What a pet can wear and read. The server checks the same rules again. */
import type { ItemRow } from "../ui/data.ts";
import { numberOf } from "./hero.ts";
import { looksOf, type Pet } from "./pets.ts";

/** The eight places in the order of the server, equ1 to equ8. The last two hold treasures made for one kind of pet. */
export const GEAR = ["Sừng", "Vòng", "Chuông", "Cánh", "Giáp", "Vai", "Thuộc tính I", "Thuộc tính II"] as const;
const FIRST_GEAR = 900;
const BOOK = 506;
/** The first places are open from the start, the others cost gold, more for a better kind of pet. */
const FIRST_PAID = 6;
const COSTS = [10, 20, 40, 70, 110, 160, 220, 290, 370, 460] as const;
const DEARER: Readonly<Record<number, number>> = { 1: 1, 2: 3, 3: 10 };

/** Which gear place a piece belongs to, from 1. Nothing for all other things. */
export const gearPlace = ([, , , , , , , type]: ItemRow): number | undefined => (type >= FIRST_GEAR && type < FIRST_GEAR + GEAR.length ? type - FIRST_GEAR + 1 : undefined);
export const isPetBook = (row: ItemRow): boolean => row[7] === BOOK;
export const wornBy = (pet: Pet, place: number): number => numberOf(pet, `equ${place}`);

const kindOf = (pet: Pet): number => numberOf(looksOf(pet), "classId");
export function whyNotWear(pet: Pet, [, , , level, , classes, , , only = []]: ItemRow): string | undefined {
  if (numberOf(pet, "level") < level) return `Pet cần cấp ${level}`;
  if (classes.length > 0 && !classes.includes(kindOf(pet))) return "Không hợp hệ pet này";
  return only.length > 0 && !only.includes(numberOf(looksOf(pet), "id")) ? "Dành riêng cho pet khác" : undefined;
}
export function whyNotRead(pet: Pet, [, , , , , classes, , , , quality = 0]: ItemRow): string | undefined {
  if (!classes.includes(kindOf(pet))) return "Không hợp hệ pet này";
  return numberOf(looksOf(pet), "qLevel") < quality ? "Pet chưa đủ phẩm chất" : undefined;
}
/** Clears one skill of a pet. */
export const ERASER = 1364;
/** What raises a skill, by the quality of the pet, and how many of them the level it has now asks for. */
const RAISERS: Readonly<Record<number, number>> = { 1: 1365, 2: 1366, 3: 1367 };
const RAISER_COUNTS: Readonly<Record<number, number>> = { 1: 1, 2: 3 };
/** Nothing when the skill cannot go higher. */
export function raising(pet: Pet, level: number): { readonly item: number; readonly count: number } | undefined {
  const [item, count] = [RAISERS[numberOf(looksOf(pet), "qLevel")], RAISER_COUNTS[level]];
  return item && count ? { item, count } : undefined;
}
/** What it costs to open a skill place, counted from 1. */
export const openingCost = (pet: Pet, place: number): number | undefined => {
  const cost = COSTS[place - FIRST_PAID];
  return cost && cost * (DEARER[numberOf(looksOf(pet), "qLevel")] ?? 1);
};
