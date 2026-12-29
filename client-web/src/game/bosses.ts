/** The handbook of monsters: which bosses can be fought today and how often. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import type { Session } from "./session.ts";

export interface Boss { readonly id: number; readonly name: string; readonly level: number; readonly look: string; readonly hue: number; readonly strong: boolean; readonly award: string }
/** `left` counts all bosses together, `each` is how often one boss can be fought a day. */
export interface Handbook { readonly left: number; readonly each: number; readonly fought: Readonly<Record<string, number>>; readonly quick: ReadonlySet<number> }

/** Bosses farther below the player are left out of the first list, as in the original. */
const REWARD_GAP = 10;
export const GROUPS = ["Có thưởng", "BOSS cao cấp", "Lv0 ~ Lv49", "Lv50 ~ Lv79", "Lv80 ~ Lv99", "Lv100 ~ Lv119", "Lv120 ~ Lv139", "Lv140 ~ Lv150", "Lv151 ~ Lv170"] as const;
const LEVELS: readonly (readonly [from: number, to: number])[] = [[0, 49], [50, 79], [80, 99], [100, 119], [120, 139], [140, 150], [151, 170]];

export function handbookOf(value: Value | undefined): Handbook {
  const { total, each, t, data } = dict(value);
  const { n, data: marks, dfd } = dict(data);
  if (t === undefined) throw new Error("Chưa đọc được Sổ Tay Ma Thú.");
  const fought = Object.fromEntries(Object.entries(dict(marks)).map(([id, one]) => [id, Number(dict(one).n ?? 0)]));
  return { left: Math.max(0, Number(total ?? 0) - Number(n ?? 0)), each: Number(each ?? 0), fought, quick: new Set(Object.values(dict(dfd)).map(Number)) };
}
export const readHandbook = async (session: Session): Promise<Handbook> => handbookOf(await session.ask("bossDailyGetData"));

export function bossesIn(all: readonly Boss[], group: number, level: number): readonly Boss[] {
  if (group === 0) return all.filter((boss) => level - boss.level <= REWARD_GAP);
  if (group === 1) return all.filter(({ strong }) => strong);
  const [from, to] = LEVELS[group - 2]!;
  return all.filter((boss) => boss.level >= from && boss.level <= to);
}
/** A boss has never more fights left than the whole handbook. */
export const timesOf = ({ id }: Boss, { left, each, fought }: Handbook): number => Math.max(0, Math.min(left, each - (fought[id] ?? 0)));
