/** What a turn-based fight is made of: fighters on 20 places, the rounds the server tells, and the orders a player gives. No drawing here. */
import type { Value } from "../net/channel.ts";

export type Dict = Readonly<Record<string, Value>>;
export const dict = (value: Value | undefined): Dict => (value && typeof value === "object" && !Array.isArray(value) ? (value as Dict) : {});
/** Lists arrive as lists or as numbered objects. */
export const listOf = (value: Value | undefined): readonly Value[] => (Array.isArray(value) ? value : Object.values(dict(value)));

export type Kind = "hero" | "pet" | "creature";
const KINDS: Readonly<Record<number, Kind>> = { 2: "hero", 12: "creature", 39: "pet" };
export interface Fighter {
  readonly place: number; readonly kind: Kind; readonly id: string; readonly owner: string; readonly name: string; readonly look: string; readonly hue: number; readonly level: number;
  readonly hp: number; readonly hpMax: number; readonly mp: number; readonly mpMax: number; /** Points for the skills of magic weapons. Only players have them. */ readonly sp: number; readonly spMax: number; readonly boss: boolean; /** Stronger than others of its kind, but no boss. */ readonly strong?: boolean;
}
export interface Opening { readonly fighters: readonly Fighter[]; readonly guest: boolean; readonly sneak: number }
export interface Deed { readonly from: number; readonly to: number; readonly act: number; readonly delay: number; readonly source: Dict; readonly target: Dict; readonly arrivals: readonly Fighter[]; readonly words: string }
export interface Script { readonly rounds: readonly (readonly Deed[])[]; readonly ended: boolean }
export interface Order { readonly tid: number; readonly action: number; readonly id: number; readonly level: number }
export interface Skill { readonly id: number; readonly name: string; readonly icon: string; readonly target: number; readonly mp: number; readonly sp: number; readonly level: number }

export const Action = { attack: -10, defend: -20, escape: -30, timeout: -40, skill: -50, catch: -70, position: -80, item: -60, pet: -100 } as const;
export const NOBODY = -1;
const STRONG = 2;
/** A new creature that walks in between two waves. */
const NEWCOMER = 9_999_999_999;
const FIRST_OF_OURS = 10;
const FRONT_FROM = 5;

const place = (value: Value | undefined): number => (value === undefined || value === null || value === "" ? NOBODY : Number(value));
export function fighterOf(value: Value): Fighter | undefined {
  const about = dict(value);
  const kind = KINDS[Number(about.type)];
  if (!kind) return undefined;
  const number = (key: string): number => Number(about[key] ?? 0) || 0;
  return {
    place: number("battleId"), kind, id: String(about.id), owner: String(about.cid ?? ""), name: String(about.name ?? ""), look: String(about.resCode ?? ""), hue: number("colorCode"), level: number("level"),
    hp: number("hp"), hpMax: Math.max(1, number("hpMax")), mp: number("mp"), mpMax: number("mpMax"), sp: number("sp"), spMax: number("spMax"), boss: number("bossFlag") > 0, ...(number("bossFlag") === STRONG ? { strong: true } : {}),
  };
}
const fightersOf = (values: readonly Value[]): readonly Fighter[] => values.map(fighterOf).filter((one) => one !== undefined);
export function openingOf(value: Value): Opening {
  const about = dict(value);
  return { fighters: fightersOf(listOf(about.cList)), guest: Boolean(about.guest), sneak: Number(about.sneakFlag ?? 0) || 0 };
}
export function scriptOf(value: Value): Script {
  const steps = listOf(value).map((step) => listOf(step).map(dict).filter((deed) => Object.keys(deed).length > 0));
  const rounds = steps.map((step) => step.filter(({ end }) => !end).map((deed): Deed => {
    const newcomer = Number(deed.sid) === NEWCOMER;
    return {
      from: newcomer ? NOBODY : place(deed.sid), to: newcomer ? NOBODY : place(deed.tid), act: Number(deed.bid ?? 0), delay: Number(deed.delay ?? 0) || 0,
      source: newcomer ? {} : dict(deed.sSObj), target: newcomer ? {} : dict(deed.tSObj), words: String(deed.title ?? "").split("|")[0]!,
      arrivals: fightersOf(newcomer ? [deed.sSObj ?? null] : [...(deed.pet ? [deed.pet] : []), ...listOf(deed.creList)]),
    };
  })).filter((step) => step.length > 0);
  return { rounds, ended: steps.some((step) => step.some(({ end }) => Boolean(end))) };
}

const Blow = { strike: 3, magic: 7, dodge: 10140 } as const;
/** A cast that hits several: the blows follow in one of the next two steps, each told by the one who suffers it. */
export const spreads = (deed: Deed, later: readonly (readonly Deed[])[]): boolean =>
  Boolean(deed.source.skill) && Object.keys(deed.target).length === 0 && later.slice(0, 2).some((round) => round.some((one) => one.to === deed.from && one.from !== deed.from && (one.source.hHp !== undefined || one.act === Blow.dodge)));
/** The server tells a miss only by leaving everything out. A cast without a skill is a throw for a pet, or medicine. */
export function missed({ from, to, act, source, target }: Deed, round: readonly Deed[], guest: boolean, casts: boolean): boolean {
  if (from < 0 || to < 0 || isOurs(from, guest) === isOurs(to, guest)) return false;
  if (act !== Blow.strike && !(act === Blow.magic && (casts || source.skill))) return false;
  return !source.catchF && Object.keys(target).every((key) => key === "attackEff") && !round.some((one) => one.from === to);
}

/** What is missing for a skill, in words, or nothing when it can be paid. */
export function lackFor({ mp, sp }: Pick<Skill, "mp" | "sp">, has: { readonly mp: number; readonly sp: number }): string | undefined {
  if (mp > has.mp) return "Không đủ mana.";
  return sp > has.sp ? `Không đủ SP (cần ${sp}, đang có ${has.sp}).` : undefined;
}

export const isOurs = (at: number, guest: boolean): boolean => (at >= FIRST_OF_OURS) !== guest;
export interface Standing { readonly about: Fighter; readonly alive: boolean }

/** Whom a skill may be aimed at; the numbers are the target types of the skill table. */
export function mayAim(target: number, actor: Fighter, other: Standing, guest: boolean): boolean {
  const { about } = other;
  const [mate, hero] = [isOurs(about.place, guest), about.kind === "hero"];
  switch (target) {
    case 1: return about.place === actor.place;
    case 2: return about.place === actor.place || (hero && about.id === actor.owner);
    case 3: return about.kind === "pet" && (about.place === actor.place || about.owner === actor.id);
    case 4: return !mate && other.alive;
    case 5: return !mate && hero && other.alive;
    case 6: return !mate && !hero && other.alive;
    case 7: return !mate && !about.boss && other.alive;
    case 8: return mate;
    case 9: return mate && hero;
    case 10: return mate && about.kind === "pet";
    case 12: return hero;
    default: return other.alive;
  }
}
/** A living enemy in the front row, or any other living one. */
export function anyEnemy(all: readonly Standing[], guest: boolean, random: () => number = Math.random): number {
  const enemies = all.filter(({ about, alive }) => alive && !isOurs(about.place, guest));
  const front = enemies.filter(({ about }) => about.place % FIRST_OF_OURS >= FRONT_FROM);
  const from = front.length > 0 ? front : enemies;
  return from[Math.floor(random() * from.length)]?.about.place ?? NOBODY;
}
