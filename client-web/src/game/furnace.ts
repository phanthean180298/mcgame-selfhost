/** "Lò Luyện Thần Bí": things of the bag and other stocks melt into crystals, and the crystals train the soul. */
import { md5 } from "../net/md5.ts";
import { numberOf } from "./hero.ts";
import type { Bonus, Owned } from "./items.ts";
import type { Session } from "./session.ts";
import { dict } from "./battle.ts";

/** Another stock that melts: the name the server counts it under, its number in the table and the crystals for one. */
export interface Stock { readonly key: string; readonly name: string; readonly type: number; readonly value: number }
export interface SoulStep { readonly need: number; readonly gives: readonly Bonus[] }
export interface FurnaceData {
  /** Crystals for one item, by "item/colour". */
  readonly items: Readonly<Record<string, number>>;
  readonly stocks: readonly Stock[];
  readonly steps: readonly SoulStep[];
  readonly names: Readonly<Record<string, string>>;
  readonly rules: readonly [items: string, stocks: string, soul: string];
}
export const TOP = 100;
export const FROM_LEVEL = 50;

export const worthOf = ({ equipment, template, color }: Owned, { items }: FurnaceData): number => (equipment ? 0 : items[`${template}/${color}`] ?? 0);
export const sumOfItems = (chosen: readonly Owned[], data: FurnaceData): number => chosen.reduce((sum, one) => sum + worthOf(one, data) * one.count, 0);
export const sumOfStocks = (counts: Readonly<Record<number, number>>, { stocks }: FurnaceData): number => stocks.reduce((sum, { type, value }) => sum + value * (counts[type] ?? 0), 0);

const melt = async (session: Session, call: string, what: Readonly<Record<string, boolean | number>>, password: string): Promise<number> => {
  const before = numberOf(session.self, "mysteryCrystal");
  const crystals = Number(dict(await session.ask(call, what, md5(password))).num) || 0;
  session.learnSouls({ mysteryCrystal: crystals });
  return crystals - before;
};
/** Both give back how many crystals came out. */
export const meltItems = (session: Session, chosen: readonly Owned[], password: string): Promise<number> => melt(session, "MysteryExchangeItem", Object.fromEntries(chosen.map(({ id }) => [id, true])), password);
export const meltStocks = (session: Session, counts: Readonly<Record<number, number>>, password: string): Promise<number> => melt(session, "MysteryExchangeScore", Object.fromEntries(Object.entries(counts).filter(([, count]) => count > 0)), password);
/** All crystals go into the soul, one for one. */
export async function trainSoul(session: Session): Promise<void> {
  const { soulLvl, soulExp } = dict(await session.askUnless("onSystemMidMsgOrNote", "trainSoul"));
  session.learnSouls({ trainSoulLvl: Number(soulLvl) || 0, trainSoulExp: Number(soulExp) || 0 });
}
