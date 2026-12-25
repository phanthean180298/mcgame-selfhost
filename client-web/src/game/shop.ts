/** What shops sell, what it costs and which money pays for it. */
import type { Bonus } from "./items.ts";
import type { Dict } from "./battle.ts";

/** Kinds of money. Numbers above 0 are point currencies of the server. */
export const [SILVER, GOLD, POINT] = [-1, -2, -3];
export type Price = readonly [kind: number, amount: number];
export type Currency = readonly [key: string, name: string];
/** One thing on sale. Unbound ones take only money that is not bound. */
export type Good = readonly [id: number, equipment: number, template: number, prices: readonly Price[], unbound: number, color: number, bonuses: readonly Bonus[], prefix?: number];
export interface Shops { readonly people: Readonly<Record<string, readonly Good[]>>; readonly big: readonly (readonly [name: string, goods: readonly Good[]])[]; readonly currencies: Readonly<Record<string, Currency>> }
export interface Sales { readonly i: Readonly<Record<string, number>>; readonly e: Readonly<Record<string, number>> }

/** What the player chose to pay with: bound money, which binds the thing, or free money. */
export interface Pay { readonly silver: "moneyBind" | "money"; readonly gold: "goldBind" | "gold" }
export const PURSES: Readonly<Record<string, string>> = { moneyBind: "N.phiếu", money: "Bạc", goldBind: "K.phiếu", gold: "Vcoin" };
/** The numbers changeMoneyType wants. */
export const PURSE_NUMBERS = { moneyBind: 1, money: 2, goldBind: 3, gold: 4 } as const;
export type Purse = keyof typeof PURSE_NUMBERS;
export const MOST = 99_999;

/** Which money a price takes: its name in the server's numbers and the one to show. */
export function purseOf(kind: number, unbound: boolean, pay: Pay, currencies: Shops["currencies"]): Currency {
  if (kind === POINT) return ["point", "Điểm"];
  if (kind > 0) return currencies[kind] ?? [`currency${kind}`, "điểm"];
  const key = kind === SILVER ? (unbound ? "money" : pay.silver) : unbound ? "gold" : pay.gold;
  return [key, PURSES[key]!];
}
/** Medicines for the loyalty and the life of pets. Both are always full. */
const RETIRED: ReadonlySet<number> = new Set([425, 426, 427, 1534]);
/** What is still sold: bonus points buy nothing any more. */
export const isSold = ([, equipment, template, prices]: Good): boolean => !(equipment === 0 && RETIRED.has(template)) && !prices.some(([kind]) => kind === POINT);
export interface Cost { readonly key: string; readonly name: string; readonly amount: number; readonly enough: boolean }
export const costOf = ([, , , prices, unbound]: Good, count: number, self: Dict, pay: Pay, currencies: Shops["currencies"]): readonly Cost[] => prices.map(([kind, each]) => {
  const [key, name] = purseOf(kind, unbound === 1, pay, currencies);
  return { key, name, amount: each * count, enough: Number(self[key] ?? 0) >= each * count };
});
