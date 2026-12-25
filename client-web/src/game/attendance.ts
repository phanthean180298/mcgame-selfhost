/** Daily attendance: one gift a day, a random one on the surprise day, gold on the thank-you day, and a chance for one more that grows with every day. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";
import type { Session } from "./session.ts";

export const LEAST_LEVEL = 50;
export const WEEK = 7;
export const FULL_CHANCE = 100;
export const WEEKDAYS = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"] as const;
/** The server tells what a gift is for by these numbers. */
const KINDS = { daily: 1, surprise: 2, extra: 4 } as const;

export interface Gift { readonly item: number; readonly count: number }
export interface Signed { readonly days: ReadonlySet<number>; readonly chance: number; readonly awardDay: number; readonly hasAward: boolean }
export interface Attendance {
  readonly year: number; readonly month: number; readonly today: number;
  /** The first day of this month that counts, later than 1 only when the event began in it. */
  readonly first: number;
  readonly surpriseDay: number; readonly luckyDay: number;
  /** What must be spent and what comes back, for this week. */
  readonly need: number; readonly gold: number;
  readonly latePrice: number; readonly chancePrice: number; readonly sellsChance: boolean;
  readonly gifts: Readonly<Record<keyof typeof KINDS, readonly Gift[]>>;
  readonly signed: Signed;
}

export function signedOf(value: Value | undefined): Signed {
  const { actDays, crit, getAwardTime } = dict(value);
  const { day, flag } = dict(getAwardTime);
  return { days: new Set(Object.entries(dict(actDays)).filter(([, is]) => is === true).map(([one]) => Number(one))), chance: Number(crit ?? 0), awardDay: Number(day ?? 0), hasAward: flag === true };
}
function firstDay(start: number, year: number, month: number): number {
  const began = new Date(start);
  return start > 0 && began.getFullYear() === year && began.getMonth() + 1 === month ? began.getDate() : 1;
}
export function attendanceOf(value: Value | undefined): Attendance {
  const { time, conf, data } = dict(value);
  const [now, rules] = [dict(time), dict(conf)];
  const [year, month, today] = [Number(now.year), Number(now.month), Number(now.date)];
  if (!year || !month || !today) throw new Error("Chưa đọc được bảng báo danh.");
  const gifts = listOf(rules.iInfo).map(dict);
  const giftsFor = (kind: number): readonly Gift[] => gifts.filter(({ inc }) => Number(inc) === kind).map(({ iid, number }) => ({ item: Number(iid), count: Number(number) }));
  /** The server gives a week of the month as days 1 to 7, 8 to 14 and so on. */
  const week = String(Math.ceil(today / WEEK));
  const ofWeek = (list: Value | undefined): number => Number((Array.isArray(list) ? list[Number(week)] : dict(list)[week]) ?? 0);
  return {
    year, month, today, first: firstDay(Number(rules.start ?? 0), year, month),
    surpriseDay: Number(rules.surpriseDay) % WEEK, luckyDay: Number(rules.luckyDay) % WEEK,
    need: ofWeek(rules.luckyPoint), gold: ofWeek(rules.luckyGold),
    latePrice: Number(rules.retroactivePrice), chancePrice: Number(rules.critPrice), sellsChance: Number(rules.closeOnKey) !== 0,
    gifts: { daily: giftsFor(KINDS.daily).slice(0, 1), surprise: giftsFor(KINDS.surprise).slice(0, 5), extra: giftsFor(KINDS.extra) },
    signed: signedOf(data),
  };
}
export const readAttendance = async (session: Session): Promise<Attendance> => attendanceOf(await session.ask("initDailySignInActData"));

export interface Day { readonly day: number; readonly column: number; readonly kind: "" | "surprise" | "lucky"; readonly isSigned: boolean; readonly isToday: boolean }
export function daysOf({ year, month, today, surpriseDay, luckyDay, signed }: Attendance): readonly Day[] {
  const before = new Date(year, month - 1, 1).getDay();
  return Array.from({ length: new Date(year, month, 0).getDate() }, (_, index) => {
    const column = (before + index) % WEEK;
    return { day: index + 1, column, kind: column === surpriseDay ? "surprise" : column === luckyDay ? "lucky" : "", isSigned: signed.days.has(index + 1), isToday: index + 1 === today };
  });
}
/** Days before today without a mark. Paying marks the earliest one. */
export const missedDays = ({ first, today, signed }: Attendance): readonly number[] =>
  Array.from({ length: Math.max(0, today - first) }, (_, index) => first + index).filter((day) => !signed.days.has(day));
export const canTakeAward = (all: Attendance): boolean =>
  all.signed.awardDay === all.today && !all.signed.hasAward && all.signed.days.has(all.today) && missedDays(all).length === 0;
