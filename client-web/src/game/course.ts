/** The training course of the month: goals pay experience, every level gives one thing of the free row and one of the paid row. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";

export const [LEVELS, LEVEL_EXP, LEVEL_GOLD, PAID_GOLD] = [70, 500, 300, 680] as const;
const [DAILY_EXP, SPECIAL_EXP, WEEKLY_EXP, NEXT_BIG] = [120, 150, 280, 5];
export type Award = readonly [template: number, count: number];
export interface CourseData { readonly rules: string; readonly pictures: Readonly<Record<"banner" | "step" | "special" | "lock" | "room", string>>; readonly free: readonly Award[]; readonly paid: readonly Award[]; readonly daily: Readonly<Record<string, string>>; readonly weekly: Readonly<Record<string, string>> }
export interface Goal { readonly id: number; readonly words: string; readonly exp: number; readonly isSpecial: boolean; readonly isReady: boolean }
export interface Course {
  readonly start: string; readonly end: string; readonly days: number; readonly level: number; readonly exp: number; readonly isPaid: boolean;
  /** Up to which level each row was taken. */
  readonly freeTaken: number; readonly paidTaken: number;
  /** Undefined until the player opens the goals of the day. */
  readonly daily: readonly Goal[] | undefined; readonly weekly: readonly Goal[];
}

function goalsOf(value: Value | undefined, names: Readonly<Record<string, string>>, expOf: (id: number) => number, special: number): readonly Goal[] {
  return Object.entries(dict(value ?? null)).filter(([, state]) => state).map(([key, state]) => {
    const id = Number(key);
    const isOver = state === "exped" || state === "true";
    return { id, words: `${names[key] ?? key}: ${isOver ? "Đã hoàn thành" : String(state)}`, exp: expOf(id), isSpecial: id === special, isReady: state === "true" };
  }).toSorted((one, two) => one.id - two.id);
}
export function courseOf(news: Value, names: Pick<CourseData, "daily" | "weekly">): Course {
  const { start, end, days, flag } = dict(news);
  const facts = dict(flag ?? null);
  const special = Number(facts.spIndex);
  const count = (value: Value | undefined): number => Number(value) || 0;
  return {
    start: String(start ?? ""), end: String(end ?? ""), days: count(days), level: count(facts.lev), exp: count(facts.exp), isPaid: count(facts.p) === 1, freeTaken: count(facts.awd1), paidTaken: count(facts.awd2),
    daily: facts.dd ? goalsOf(facts.dd, names.daily, (id) => (id === special ? SPECIAL_EXP : DAILY_EXP), special) : undefined,
    weekly: goalsOf(facts.wd, names.weekly, () => WEEKLY_EXP, -1),
  };
}
/** The next level with a big prize, or undefined at the end. */
export const bigAfter = (level: number): number | undefined => { const next = (Math.floor(level / NEXT_BIG) + 1) * NEXT_BIG; return next <= LEVELS ? next : undefined; };
