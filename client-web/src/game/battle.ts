/** What a turn-based fight is made of: fighters on 20 places, the rounds the server tells, and the orders a player gives. No drawing here. */
import type { Value } from "../net/channel.ts";
import { gearOf, type Gear } from "./worn.ts";

export type Dict = Readonly<Record<string, Value>>;
export const dict = (value: Value | undefined): Dict => (value && typeof value === "object" && !Array.isArray(value) ? (value as Dict) : {});
/** Lists arrive as lists or as numbered objects. */
export const listOf = (value: Value | undefined): readonly Value[] => (Array.isArray(value) ? value : Object.values(dict(value)));

export type Kind = "hero" | "pet" | "creature";
const KINDS: Readonly<Record<number, Kind>> = { 2: "hero", 12: "creature", 39: "pet" };
export interface Fighter {
  readonly place: number; readonly kind: Kind; readonly id: string; readonly owner: string; readonly name: string; readonly look: string; /** The small picture of the face. */ readonly icon?: string; readonly hue: number; readonly level: number;
  readonly hp: number; readonly hpMax: number; readonly mp: number; readonly mpMax: number; /** Points for the skills of magic weapons. Only players have them. */ readonly sp: number; readonly spMax: number; readonly boss: boolean; /** Stronger than others of its kind, but no boss. */ readonly strong?: boolean; readonly gear?: Gear;
}
export interface Opening { readonly fighters: readonly Fighter[]; readonly guest: boolean; readonly sneak: number }
export interface Deed { readonly from: number; readonly to: number; readonly act: number; readonly delay: number; readonly source: Dict; readonly target: Dict; readonly arrivals: readonly Fighter[]; readonly words: string }
export interface Script { readonly rounds: readonly (readonly Deed[])[]; readonly ended: boolean }
export interface Order { readonly tid: number; readonly action: number; readonly id: number; readonly level: number }
export interface Skill { readonly id: number; readonly name: string; readonly icon: string; readonly target: number; readonly mp: number; readonly sp: number; readonly level: number; /** Life it costs. As with the mana, less than 1 is a share of the most one can have. */ readonly hp?: number; /** The kind of the skill table. */ readonly type?: number; /** A blow by hand, which somebody in front can block. */ readonly close?: boolean; /** The shape of the area and how many it holds. Without them it reaches one. */ readonly area?: number; readonly targets?: number }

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
    place: number("battleId"), kind, id: String(about.id), owner: String(about.cid ?? ""), name: String(about.name ?? ""), look: String(about.resCode ?? ""), ...(about.iconCode ? { icon: String(about.iconCode) } : {}), hue: number("colorCode"), level: number("level"),
    hp: number("hp"), hpMax: Math.max(1, number("hpMax")), mp: number("mp"), mpMax: number("mpMax"), sp: number("sp"), spMax: number("spMax"), boss: number("bossFlag") > 0, ...(number("bossFlag") === STRONG ? { strong: true } : {}),
    ...(kind === "hero" ? { gear: gearOf(value) } : {}),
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
/** The blow on several that is struck beside the first of them. The server marks skills of the close kind, and sends no way there. `around`: the picture is a sweep about oneself. */
export const walksUp = (deed: Deed, later: readonly (readonly Deed[])[], around = false): boolean =>
  deed.from !== deed.to && (Boolean(deed.source.near) || (around && deed.act === Blow.strike && spreads(deed, later)));
/** The server tells a miss only by leaving everything out. A cast without a skill is a throw for a pet, or medicine. */
export function missed({ from, to, act, source, target }: Deed, round: readonly Deed[], guest: boolean, casts: boolean): boolean {
  if (from < 0 || to < 0 || isOurs(from, guest) === isOurs(to, guest)) return false;
  if (act !== Blow.strike && !(act === Blow.magic && (casts || source.skill))) return false;
  /** A skill that only lays a state on somebody tells nothing when the state does not take. Nobody steps aside from that. */
  if (source.noBlow) return false;
  return !source.catchF && Object.keys(target).every((key) => key === "attackEff") && !round.some((one) => one.from === to);
}

const LEVELS = 10;
/** A level below the learned one, which may be used as in the original. Every level has its own number, under the same name. */
export function lowerLevel(learned: readonly Skill[], id: number, now: { readonly name: string; readonly mp: number; readonly sp: number; readonly target: number } | undefined): Skill | undefined {
  const own = learned.find(({ name, id: highest }) => name === now?.name && id < highest && highest - id < LEVELS);
  return own && now ? { ...own, ...now, id, level: Math.max(1, own.level - (own.id - id)) } : undefined;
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
const inFront = (place: number): boolean => place % FIRST_OF_OURS >= FRONT_FROM;
/** Stands in the back row with somebody alive right before him. */
export const isCovered = (place: number, all: readonly Standing[]): boolean => !inFront(place) && all.some(({ about, alive }) => alive && about.place === place + FRONT_FROM);
/** The rule of the original for plain blows and close skills: one covered cannot strike another covered one. */
export const reaches = (from: number, to: number, all: readonly Standing[]): boolean => !isCovered(to, all) || !isCovered(from, all);
/** The places a skill may be aimed at now. */
export const goalsOf = (skill: Skill, actor: Fighter, all: readonly Standing[], guest: boolean): readonly number[] =>
  all.filter((other) => mayAim(skill.target, actor, other, guest) && (!skill.close || reaches(actor.place, other.about.place, all))).map(({ about }) => about.place);
/** The rows of the field as in the original (BATTLE_ID): two of theirs, two of ours, each from left to right. */
const ROWS = [[4, 2, 0, 1, 3], [9, 7, 5, 6, 8], [18, 16, 15, 17, 19], [13, 11, 10, 12, 14]] as const;
const Area = { pair: 1, row: 2, cross: 3, any: 4 } as const;
/** The places where the characters stood when the fight began. They keep their rank when a character and its pet change places. */
export const leadsOf = (fighters: readonly Fighter[]): ReadonlySet<number> => new Set(fighters.filter(({ kind }) => kind === "hero").map(({ place }) => place));
/** Whom random targets take first: monsters row by row, a team of players column by column with the place of the character first. The server ranks alike in random_rank.go. */
function randomRank(place: number, leads: ReadonlySet<number>): number {
  const half = Math.floor(place / FIRST_OF_OURS);
  if (![...leads].some((lead) => Math.floor(lead / FIRST_OF_OURS) === half)) return place;
  return half * FIRST_OF_OURS + (place % FRONT_FROM) * 2 + (leads.has(place) ? 0 : 1);
}
/**
 * Everybody a skill reaches when it is aimed at one place, by the rules of the original (battleGetTargetList).
 * The server decides with the same rules in target_resolver.go. Unlike the original, places without anybody alive use up no target (Phan, 30 Dec 2026):
 * a row goes on to the next one in it, a pair takes nobody else, and a cross takes whoever stands nearest, of two equally near the one on the left.
 */
export function areaOf({ target, area = 0, targets = 1 }: Skill, actor: Fighter, place: number, all: readonly Standing[], guest: boolean, leads: ReadonlySet<number> = leadsOf(all.map(({ about }) => about))): readonly number[] {
  const wanted = all.filter((one) => mayAim(target, actor, { ...one, alive: true }, guest));
  const alive = new Set(wanted.filter((one) => one.alive).map(({ about }) => about.place));
  const y = ROWS.findIndex((row) => row.some((one) => one === place));
  const x = ROWS[y]?.findIndex((one) => one === place) ?? NOBODY;
  const at = (column: number, row = y): number => ROWS[row]?.[column] ?? NOBODY;
  const behind = at(x, y % 2 === 0 ? y + 1 : y - 1);
  const half = Math.floor(place / FIRST_OF_OURS);
  const cross = [behind, at(x - 1), at(x + 1), place];
  const near = ROWS.flatMap((row, line) => row.map((one, column) => ({ one, far: (column - x) ** 2 + (line - y) ** 2, column })))
    .filter(({ one }) => Math.floor(one / FIRST_OF_OURS) === half && !cross.includes(one)).sort((one, two) => one.far - two.far || one.column - two.column).map(({ one }) => one);
  const shapes: Readonly<Record<number, readonly number[]>> = {
    [Area.pair]: [behind, place],
    [Area.row]: [place, ...[1, 2, 3, 4].flatMap((far) => [at(x - far), at(x + far)])],
    [Area.cross]: [...cross, ...near],
    [Area.any]: [...[...alive].filter((one) => one !== place).sort((one, two) => randomRank(one, leads) - randomRank(two, leads)).slice(0, Math.max(0, targets - 1)), place],
  };
  return shapes[area]?.filter((one) => alive.has(one)).slice(0, Math.max(1, targets)) ?? [place];
}
/** Whom the automatic player strikes: from the back row only one who is not covered, otherwise any living enemy. */
export function anyEnemy(all: readonly Standing[], guest: boolean, from: number, close = true, random: () => number = Math.random): number {
  const enemies = all.filter(({ about, alive }) => alive && !isOurs(about.place, guest));
  const open = close && !inFront(from) ? enemies.filter(({ about }) => !isCovered(about.place, all)) : enemies;
  return open[Math.floor(random() * open.length)]?.about.place ?? NOBODY;
}
