/** "Huy Chương Mạo Hiểm": a hundred steps, ten for each medal. The gains of all steps add up. */
import { dict, listOf } from "./battle.ts";
import type { Bonus } from "./items.ts";
import type { Session } from "./session.ts";
import type { Value } from "../net/channel.ts";

export interface ExplorerStep { readonly name: string; readonly cost: number; readonly gives: readonly Bonus[] }
export interface ExplorerMedal { readonly name: string; readonly dark: string; readonly lit: string; readonly words: string }
export interface ExplorerData { readonly steps: readonly ExplorerStep[]; readonly medals: readonly ExplorerMedal[]; readonly names: Readonly<Record<string, string>>; readonly tips: readonly string[]; readonly rules: string }
export interface Explorer { readonly level: number; readonly gains: Readonly<Record<string, number>>; readonly points: number; readonly progress: number }

export const STEPS = 10;
export const PRICES = [50, 500] as const;

export function explorerOf(answer: Value): Explorer {
  const [level, gains, points, progress] = listOf(answer);
  return { level: Number(level) || 0, points: Number(points) || 0, progress: Number(progress) || 0, gains: Object.fromEntries(Object.entries(dict(gains)).map(([prop, amount]) => [prop, Number(amount) || 0])) };
}
/** A medal is lit from its first step on, and its prize counts from the last of its ten. */
export const isLit = (level: number, medal: number): boolean => level > medal * STEPS;
export const isWhole = (level: number, medal: number): boolean => level >= (medal + 1) * STEPS;

export const readExplorer = async (session: Session): Promise<Explorer> => explorerOf(await session.askList("initEMPanel", session.self.cid ?? 0));
/** The server answers with "updateEMPanel" or with a note. */
export const raise = (session: Session): void => session.sendOnly("levelUpEMedal", session.self.cid ?? 0);
export const raiseWithGold = (session: Session, large: boolean): void => session.sendOnly("levelUpEMedalByGold", session.self.cid ?? 0, large ? 1 : 0);
