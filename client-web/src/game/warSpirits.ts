/** "Chiến Hồn Bạo Nộ": eight spirits. Each rises with stones of courage, and its emblem with stones of will. */
import { dict } from "./battle.ts";
import type { Bonus } from "./items.ts";
import type { Session } from "./session.ts";
import type { Value } from "../net/channel.ts";

/** What the step after this one costs, in stones or in gold, and what this one gives. */
export interface SpiritStep { readonly stones: number; readonly gold: number; readonly gives: readonly Bonus[] }
export interface Spirit { readonly name: string; readonly picture: string; readonly title: string; readonly emblem: string; readonly steps: readonly (readonly SpiritStep[])[] }
export interface SpiritData { readonly spirits: readonly Spirit[]; readonly icons: Readonly<Record<string, string>>; readonly names: Readonly<Record<string, string>>; readonly sources: readonly string[] }
/** The steps of the spirits and of their emblems, from 0. */
export interface Spirits { readonly levels: readonly (readonly number[])[] }

export const SPIRITS = 8;
export const KINDS = [
  { list: "wObj", stock: "warSprite", stone: "Dũng Khí Thạch", call: "addWarSprite", done: "thăng cấp" },
  { list: "bObj", stock: "battleSprite", stone: "Ý Chí Thạch", call: "addBattleSprite", done: "tiến hóa" },
] as const;
export type Kind = 0 | 1;

const FLAT: ReadonlySet<number> = new Set([1, 4, 5, 6, 7, 11]);
const PARTS: ReadonlySet<number> = new Set([13, 14, 31, 61]);
/** Attack and defence stand twice in the table, once for each kind of blow. The original shows them once. */
export const shownOf = (gives: readonly Bonus[]): readonly Bonus[] => gives.filter(([prop]) => prop !== 5 && prop !== 7).slice(0, 6);
const format = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 4 });
export function amountOf(prop: number, amount: number): string {
  if (FLAT.has(prop)) return format.format(Math.floor(amount));
  return PARTS.has(prop) ? format.format(amount / 10000) : `${format.format(amount / 100)}%`;
}
/** The table counts 1101 for the first step of the first spirit, and 2101 for that of its emblem. */
export const levelOf = (id: number): number => id % 100;

export function spiritsOf(answer: Value): Spirits {
  const all = dict(answer);
  return { levels: KINDS.map(({ list }) => Array.from({ length: SPIRITS }, (_, at) => levelOf(Number(dict(all[list])[at + 1]) || 0))) };
}
export const readSpirits = async (session: Session): Promise<Spirits> => spiritsOf(await session.ask("getSpWarData"));
export async function readGains(session: Session): Promise<Readonly<Record<string, number>>> {
  return Object.fromEntries(Object.entries(dict(await session.ask("getWSPBuffList"))).map(([prop, amount]) => [prop, Number(amount) || 0]));
}
/** The new steps come with "updateWSPPanel". */
export async function raiseSpirit(session: Session, kind: Kind, spirit: number, withGold: boolean): Promise<void> {
  const answer = dict(await session.ask(`${KINDS[kind].call}${withGold ? "Gold" : ""}`, spirit + 1));
  if (answer.success !== true) throw new Error("Chưa nâng được Chiến Hồn này.");
}
