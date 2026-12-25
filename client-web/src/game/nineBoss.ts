/** "Kiếp Nạn Vô Ưu": nine floors, one prize a day for the highest one won. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";

export const FLOORS = 9;
export const PRIZE_GOLD = 20;
export interface NineBossData { readonly rules: string; readonly floors: readonly { readonly picture: string; readonly words: string }[] }
export interface NineBoss { /** The highest floor ever won. */ readonly top: number; /** The highest one of today. */ readonly today: number; readonly isTaken: boolean }
export function nineBossOf(answer: Value): NineBoss {
  const { f, df } = dict(answer);
  const [, used, beaten, daily] = listOf(df ?? null);
  return { top: Number(f) || 0, today: Math.max(0, ...String(beaten ?? "").split(",").map((one) => Number(one) || 0)), isTaken: Number(used) >= Number(daily ?? 1) };
}
export const mayFight = ({ top }: NineBoss, floor: number): boolean => floor <= Math.min(FLOORS, top + 1);
