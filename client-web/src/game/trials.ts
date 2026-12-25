/** "Vùng Đất Rèn Luyện": five floors, one open after the other. Each pays once for the first win, and the best floor of a week pays once a week. */
import { dict } from "./battle.ts";
import type { Session } from "./session.ts";
import type { Value } from "../net/channel.ts";

export type Prize = readonly [item: number, count: number];
export interface TrialsData { readonly ground: string; readonly floors: readonly { readonly words: string; readonly first: readonly Prize[]; readonly weekly: readonly Prize[] }[]; readonly rules: string }
export interface Trials {
  readonly left: number;
  /** Which floors were won, by the week of the last win. */
  readonly won: readonly boolean[];
  readonly stars: readonly number[];
  readonly firstTaken: readonly boolean[];
  readonly weekTaken: string;
  readonly weeks: readonly string[];
}
export const FLOORS = 5;
export const FROM_LEVEL = 130;

export function trialsOf(answer: Value): Trials {
  const { m, n, kt, sc, a, at } = dict(answer);
  const [won, scores, taken] = [dict(kt), dict(sc), dict(a)];
  const each = <Kind>(read: (key: string) => Kind): readonly Kind[] => Array.from({ length: FLOORS }, (_, index) => read(String(index + 1)));
  return {
    left: Math.max(0, (Number(m) || 0) - (Number(n) || 0)), won: each((key) => Boolean(won[key])), weeks: each((key) => String(won[key] ?? "")),
    stars: each((key) => starsOf(Number(scores[key]) || 1)), firstTaken: each((key) => Boolean(taken[key])), weekTaken: String(at ?? ""),
  };
}
/** Stars of the original, by the health that was left in percent. */
export const starsOf = (score: number): number => (score > 65 ? 3 : score > 50 ? 2 : score > 1 ? 1 : 0);
export const isOpen = ({ won }: Trials, floor: number): boolean => floor === 0 || won[floor]! || won[floor - 1]!;
const DAY = 86_400_000;
const VIET_NAM = 7 * 3_600_000;
/** The Monday of this week in Viet Nam, written as the server does: month from 0, day, weekday. */
export function weekOf(now: number): string {
  const day = new Date(now + VIET_NAM);
  const monday = new Date(day.getTime() - ((day.getUTCDay() + 6) % 7) * DAY);
  return `${monday.getUTCMonth()}|${monday.getUTCDate()}|1`;
}
/** The highest floor won this week, 0 when there is none. */
export const bestOf = ({ weeks }: Trials, week: string): number => weeks.lastIndexOf(week) + 1;
export const readTrials = async (session: Session): Promise<Trials> => trialsOf(await session.ask("trialsPanelInit"));
/** All three are answered by "onUpdateTrialsCharData" or by a note with the reason. */
export const fight = (session: Session, floor: number): void => session.sendOnly("trialsStart", floor + 1);
export const takeFirst = (session: Session, floor: number): void => session.sendOnly("trialsFirstKillAwardTake", floor + 1);
export const takeWeekly = (session: Session): void => session.sendOnly("trialsAwardTake");
