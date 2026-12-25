/** The handbook of monsters: which bosses can be fought today, how often, and how long a high one rests. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import type { Session } from "./session.ts";

/** A common boss can be fought some times a day, a high one again after a rest. */
export interface Boss { readonly id: number; readonly name: string; readonly level: number; readonly look: string; readonly hue: number; readonly times: number; readonly rest: number; readonly award: string }
export interface Handbook { readonly left: number; readonly fought: Readonly<Record<string, number>>; readonly foughtAt: Readonly<Record<string, number>>; readonly now: number; readonly quick: ReadonlySet<number> }
export interface Chance { readonly isOpen: boolean; readonly times: number; readonly wait: number }

/** Bosses farther below the player are left out of the first list, as in the original. */
const REWARD_GAP = 10;
export const GROUPS = ["Có thưởng", "BOSS cao cấp", "Lv0 ~ Lv49", "Lv50 ~ Lv79", "Lv80 ~ Lv99", "Lv100 ~ Lv119", "Lv120 ~ Lv139", "Lv140 ~ Lv150", "Lv151 ~ Lv170"] as const;
const LEVELS: readonly (readonly [from: number, to: number])[] = [[0, 49], [50, 79], [80, 99], [100, 119], [120, 139], [140, 150], [151, 170]];

export function handbookOf(value: Value | undefined): Handbook {
  const { total, t, data } = dict(value);
  const { n, data: each, dfd } = dict(data);
  if (t === undefined) throw new Error("Chưa đọc được Sổ Tay Ma Thú.");
  const read = (key: string): Readonly<Record<string, number>> => Object.fromEntries(Object.entries(dict(each)).map(([id, one]) => [id, Number(dict(one)[key] ?? 0)]));
  return { left: Math.max(0, Number(total ?? 0) - Number(n ?? 0)), fought: read("n"), foughtAt: read("t"), now: Number(t), quick: new Set(Object.values(dict(dfd)).map(Number)) };
}
export const readHandbook = async (session: Session): Promise<Handbook> => handbookOf(await session.ask("bossDailyGetData"));

export function bossesIn(all: readonly Boss[], group: number, level: number): readonly Boss[] {
  if (group === 0) return all.filter((boss) => level - boss.level <= REWARD_GAP);
  if (group === 1) return all.filter(({ rest }) => rest > 0);
  const [from, to] = LEVELS[group - 2]!;
  return all.filter((boss) => boss.level >= from && boss.level <= to);
}
/** The time that went by since the answer counts too, so a window left open stays right. */
export function chanceOf(boss: Boss, { fought, foughtAt, now }: Handbook, passed: number): Chance {
  if (boss.rest > 0) {
    const last = foughtAt[boss.id] ?? 0;
    const wait = last > 0 ? Math.max(0, last + boss.rest - now - passed) : 0;
    return { isOpen: wait === 0, times: 0, wait };
  }
  const times = Math.max(0, boss.times - (fought[boss.id] ?? 0));
  return { isOpen: times > 0, times, wait: 0 };
}
const [SECOND, MINUTE, HOUR] = [1000, 60_000, 3_600_000];
/** The short words of the original for how long a boss still rests. */
export const waitWords = (wait: number): string =>
  wait >= HOUR ? `${Math.ceil(wait / HOUR)}H` : wait >= MINUTE ? `${Math.ceil(wait / MINUTE)}m` : `${Math.ceil(wait / SECOND)}s`;
