/** Effects that last after a fight: food, experience books, blessings, and a changed figure, which brings its own name and words. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";

const [BY_FIGHTS, BY_TIME] = [1, 2];
export interface Aura { readonly id: number; readonly state: number; readonly fights?: number; readonly until?: number; readonly own?: { readonly name: string; readonly words: string } }
/** The states of titles stand far above the stored ones, the worn title is 0. They go with the title, so no press takes them away. */
const TITLES_FROM = 2_100_000_000;
export const ofTitle = ({ id }: Aura): boolean => id === 0 || id > TITLES_FROM;
export const lasts = ({ until }: Aura, now: number): boolean => until === undefined || until > now;
/** What wears off soon stands first, the states of titles after it, so that a long list of titles hides no medicine or book. */
export const inOrder = (all: Iterable<Aura>, now: number): readonly Aura[] => {
  const left = [...all].filter((aura) => lasts(aura, now));
  return [...left.filter((aura) => !ofTitle(aura)), ...left.filter(ofTitle)];
};
export type Auras = ReadonlyMap<number, Aura>;
const auraOf = (value: Value): Aura => {
  const about = dict(value);
  const kind = Number(about.type);
  return { id: Number(about.id), state: Number(about.bid), ...(kind === BY_FIGHTS ? { fights: Number(about.battleLeft ?? 0) } : {}), ...(kind === BY_TIME ? { until: Number(about.ineffectiveTime ?? 0) } : {}),
    ...(about.name ? { own: { name: String(about.name), words: String(about.desc ?? "") } } : {}) };
};
export const AURA_CHANGES: Readonly<Record<string, (all: Auras, value: Value | undefined) => Auras>> = {
  initLongBuff: (_, all) => new Map(listOf(all).map(auraOf).map((one) => [one.id, one])),
  upLongBuff: (all, value) => { const one = auraOf(value ?? null); return one.id >= 0 ? new Map([...all, [one.id, one]]) : all; },
  delBuff: (all, id) => new Map([...all].filter(([other]) => other !== Number(id))),
};
const MINUTE = 60_000;
export function leftOf({ fights, until }: Aura, now: number): string {
  if (fights !== undefined) return `còn ${fights} trận`;
  if (until === undefined) return "";
  const minutes = Math.max(0, Math.ceil((until - now) / MINUTE));
  const [days, hours] = [Math.floor(minutes / 1440), Math.floor((minutes % 1440) / 60)];
  return `còn ${[days && `${days} ngày`, hours && `${hours} giờ`, !days && minutes % 60 && `${minutes % 60} phút`].filter(Boolean).join(" ") || "dưới 1 phút"}`;
}
