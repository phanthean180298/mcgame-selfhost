/** Decides what the automatic player does next: which quest, at which place, and which way leads there. It only plans; the server checks every step as if the player had pressed the buttons. */
import type { Dict } from "./battle.ts";
import { Corridor, isRoom, mayClimb, Tower, type Climb } from "./climbs.ts";
import type { Handbook } from "./handbook.ts";
import { dungeonJob, type DungeonPlan } from "./dungeonRuns.ts";
import { numberOf } from "./hero.ts";
import { Step, type Progress, type QuestStep, type Ways } from "./quests.ts";
import { costOf, SILVER, type Good, type Pay, type Shops } from "./shop.ts";
import { QuestState } from "./talk.ts";

export type QuestRule = readonly [type: number, minLevel: number, maxLevel: number, reborn: number, classes: readonly number[], mode: number, before: readonly number[], carried: readonly (readonly [item: number, count: number])[], from: number, to: number];
export type Ride = readonly [npc: number, to: number, choice: number, cost: number];
export type Person = readonly [map: number, x: number, y: number, name: string];
export interface AutoData {
  readonly quests: Readonly<Record<string, QuestRule>>;
  /** People to fight, by quest. */
  readonly foes: Readonly<Record<string, readonly number[]>>;
  /** Creatures that drop a wanted thing, by quest and thing. */
  readonly drops: Readonly<Record<string, Readonly<Record<string, readonly number[]>>>>;
  readonly rides: Readonly<Record<string, readonly Ride[]>>;
  readonly people: Readonly<Record<string, Person>>;
  /** Quests that come round after round, and which loop a quest belongs to. */
  readonly loops: Readonly<Record<string, LoopRule>>;
  readonly rounds: Readonly<Record<string, number>>;
  /** Monsters of a round that show up only for the player: on some maps, or where their order is read. */
  readonly bosses: Readonly<Record<string, Boss>>;
  /** Creatures to catch, by quest: only those that can be caught, and where any quality will do. */
  readonly prey: Readonly<Record<string, readonly number[]>>;
  /** What the quests of the board ask for, to know before taking one. */
  readonly needs: Readonly<Record<string, readonly Need[]>>;
  /** Who sells, by shop. */
  readonly sellers: Readonly<Record<string, readonly number[]>>;
  readonly handbook: Handbook;
  /** Quests of the merchant guilds that pay Kim Phiếu for one material and points of the day. */
  readonly exchanges: Readonly<Record<string, Exchange>>;
  /** Maps a scroll leads to. */
  readonly flights: readonly number[];
}
export type Exchange = readonly [item: number, color: number, points: number];
export type Need = readonly [kind: number, target: number, count: number];
/** Something a shop sells for silver, and the person who sells it. */
export interface Ware { readonly npc: number; readonly good: Good }
export type Wares = ReadonlyMap<number, readonly Ware[]>;
export function waresOf({ people }: Shops, sellers: AutoData["sellers"]): Wares {
  const wares = new Map<number, readonly Ware[]>();
  for (const [shop, all] of Object.entries(sellers)) for (const good of people[shop] ?? []) {
    if (good[1] === 1 || good[3].some(([kind]) => kind !== SILVER)) continue;
    wares.set(good[2], [...(wares.get(good[2]) ?? []), ...all.map((npc) => ({ npc, good }))]);
  }
  return wares;
}
export type LoopRule = readonly [npc: number, rounds: number, minLevel: number, maxLevel: number];
export type Boss = readonly [npc: number, maps: readonly number[], order: number, x: number, y: number];
export type Hunts = Readonly<Record<string, readonly number[]>>;

/** Quest types of the original. The first two together tell the main story. */
const [NEWCOMER, MAIN, WORLD, BOARD] = [1, 2, 4, 9];
const STORIES: Readonly<Partial<Record<Program, readonly number[]>>> = { main: [NEWCOMER, MAIN], side: [WORLD], board: [BOARD] };
export const Loops: Readonly<Partial<Record<Program, number>>> = { demon: 16, order: 4, training: 6, pets: 5, guild: 2, long: 9 };
export const PROGRAMS = ["dungeons", "main", "side", "board", "demon", "order", "training", "pets", "guild", "long", "strong", "handbook", "tower", "corridor", "trials", "exchange"] as const;
export type Program = (typeof PROGRAMS)[number];
/** Numbers of the climbs among the loops that are closed. */
export const Climbs: Readonly<Partial<Record<Program, number>>> = { tower: -3, corridor: -4, trials: -5 };
const doorOf = (climb: Climb, map: number): number => (climb === "tower" ? (map === Tower.hall ? map : Tower.city) : climb === "corridor" ? (isRoom(map) ? map : Corridor.city) : map);
/** Stands for the board among the loops that are closed. */
export const THE_BOARD = 0;
/** The same for the bosses of the handbook, strong ones first: both share the fights of a day. */
export const Bosses: Readonly<Partial<Record<Program, number>>> = { strong: -1, handbook: -2 };
const [ALL, ANY] = [1, 2];

/** The next step towards a map: on foot through a gate, or with a guide. */
export type Leg = { readonly by: "foot"; readonly to: number } | { readonly by: "ride"; readonly npc: number; readonly to: number; readonly choice: number; readonly cost: number } | { readonly by: "scroll"; readonly to: number };
export interface Reach { readonly steps: number; readonly first: Leg | undefined }
/** A ride counts more than a gate, so money is only spent where it saves a real detour. */
const RIDE_STEPS = 3;
/** What a scroll counts. Less than a gate: whoever carries scrolls wants no walk to another map at all. A leader takes the whole group along. A member keeps it for ways of three gates and more, because the server takes whoever flies alone out of the group. */
export const ScrollSteps = { alone: 0.5, grouped: 2.5 } as const;
const STEPS: Readonly<Record<Exclude<Leg["by"], "scroll">, number>> = { foot: 1, ride: RIDE_STEPS };

/** How far every map is, and how the way there begins. One scroll is enough for any way, and it is best used at once. */
export function reachFrom(ways: Ways, rides: AutoData["rides"], from: number, money: number, flights: readonly number[] = [], scroll: number = ScrollSteps.alone): ReadonlyMap<number, Reach> {
  const sure = new Map<number, Reach>();
  const open = new Map<number, Reach>([[from, { steps: 0, first: undefined }]]);
  while (open.size > 0) {
    const [map, reach] = [...open].reduce((best, one) => (one[1].steps < best[1].steps ? one : best));
    open.delete(map);
    sure.set(map, reach);
    const legs: readonly Leg[] = [
      ...(ways[map] ?? []).map(([, to]): Leg => ({ by: "foot", to })),
      ...(rides[map] ?? []).filter(([, , , cost]) => cost <= money).map(([npc, to, choice, cost]): Leg => ({ by: "ride", npc, to, choice, cost })),
      ...(map === from ? flights.map((to): Leg => ({ by: "scroll", to })) : []),
    ];
    for (const leg of legs) {
      const steps = reach.steps + (leg.by === "scroll" ? scroll : STEPS[leg.by]);
      if (sure.has(leg.to) || (open.get(leg.to)?.steps ?? Infinity) <= steps) continue;
      open.set(leg.to, { steps, first: reach.first ?? leg });
    }
  }
  return sure;
}

/** The rules of the server for taking a quest, so nobody walks for nothing. */
export function mayTake([, least, most, reborn, classes, mode, before, carried]: QuestRule, self: Dict, done: ReadonlySet<number>, countOf: (item: number) => number): boolean {
  const level = numberOf(self, "level");
  /** The server does not tell how often somebody was born again. */
  if (reborn > 0 || level < least || (most > 0 && level > most)) return false;
  if (classes.length > 0 && !classes.includes(numberOf(self, "classId"))) return false;
  if (carried.some(([item, count]) => countOf(item) < count)) return false;
  if (before.length === 0) return true;
  return mode === ALL ? before.every((quest) => done.has(quest)) : mode === ANY ? before.some((quest) => done.has(quest)) : true;
}

export type Job = { readonly quest: number; readonly map: number } & (
  /** For a loop the quest is the number of the loop: the server picks the round. */
  | { readonly act: "finish"; readonly npc: number }
  | { readonly act: "fight"; readonly npc: number }
  | { readonly act: "take"; readonly npc: number }
  | { readonly act: "loop"; readonly npc: number }
  | { readonly act: "boss"; readonly npc: number; readonly at: readonly [number, number] }
  | { readonly act: "summon"; readonly npc: number; readonly order: number }
  | { readonly act: "hunt"; readonly target: number }
  | { readonly act: "catch"; readonly target: number }
  | { readonly act: "buy"; readonly npc: number; readonly good: Good; readonly count: number }
  | { readonly act: "board" }
  | { readonly act: "handbook" }
  | { readonly act: "climb"; readonly climb: Climb }
  /** A dungeon that finishes by itself: start it, or collect what it brought. */
  | { readonly act: "sweep" | "claim"; readonly sweep: number });
export interface Situation {
  readonly map: number;
  readonly self: Dict;
  readonly quests: readonly Progress[];
  readonly done: ReadonlySet<number>;
  /** Quests that failed in this run. */
  readonly skipped: ReadonlySet<number>;
  readonly programs: readonly Program[];
  /** Loops that are over for now, or that the server refused. */
  readonly closed: ReadonlySet<number>;
  readonly countOf: (item: number) => number;
  /** The same without the chest, where the server takes nothing from. */
  readonly carries: (item: number) => number;
  readonly dungeons: DungeonPlan;
  /** The same for materials, which count only in the wanted colour. */
  readonly materialsOf: (item: number, color: number) => number;
  /** Points of the day that are left to spend. */
  readonly points: number;
  readonly reach: ReadonlyMap<number, Reach>;
  /** What may be bought. Nothing when the player does not want to pay. */
  readonly wares: Wares;
  readonly pay: Pay;
}
type Work = Pick<Progress, "id" | "state" | "npc"> & { readonly steps: readonly QuestStep[] };

function purchase({ target, done, need }: QuestStep, data: AutoData, { wares, pay, self, reach }: Situation): { readonly npc: number; readonly good: Good; readonly count: number; readonly map: number } | undefined {
  const count = need - done;
  return (wares.get(target) ?? []).flatMap(({ npc, good }) => {
    const map = data.people[npc]?.[0] ?? 0;
    return reach.has(map) && costOf(good, count, self, pay, {}).every(({ enough }) => enough) ? [{ npc, good, count, map }] : [];
  }).sort((one, two) => reach.get(one.map)!.steps - reach.get(two.map)!.steps)[0];
}
function workOn(quest: Work, data: AutoData, hunts: Hunts, now: Situation): Job | undefined {
  const { reach, map } = now;
  const at = (npc: number): number | undefined => data.people[npc]?.[0];
  const closest = (maps: readonly number[]): number | undefined =>
    maps.filter((one) => reach.has(one)).sort((one, two) => reach.get(one)!.steps - reach.get(two)!.steps)[0];
  if (quest.state === QuestState.done) {
    const place = at(quest.npc);
    return place !== undefined && reach.has(place) ? { act: "finish", quest: quest.id, npc: quest.npc, map: place } : undefined;
  }
  const boss = data.bosses[quest.id];
  const foe = (data.foes[quest.id] ?? []).find((npc) => reach.has(at(npc) ?? 0));
  const homes = (creatures: readonly number[]): number | undefined => closest(creatures.flatMap((creature) => hunts[creature] ?? []));
  for (const step of quest.steps) {
    const { kind, target, done, need } = step;
    if (done >= need) continue;
    if (kind === Step.kill && boss) {
      const [npc, maps, order, x, y] = boss;
      if (order > 0) return { act: "summon", quest: quest.id, npc, order, map };
      const place = closest(maps);
      return place === undefined ? undefined : { act: "boss", quest: quest.id, npc, at: [x, y], map: place };
    }
    if (kind === Step.kill && foe !== undefined) return { act: "fight", quest: quest.id, npc: foe, map: at(foe)! };
    const place = kind === Step.kill ? homes([target]) : kind === Step.collect ? homes(data.drops[quest.id]?.[target] ?? []) : undefined;
    if (place !== undefined) return { act: "hunt", quest: quest.id, target, map: place };
    const lair = kind === Step.pet && data.prey[quest.id]?.includes(target) ? homes([target]) : undefined;
    if (lair !== undefined) return { act: "catch", quest: quest.id, target, map: lair };
    const deal = kind === Step.collect ? purchase(step, data, now) : undefined;
    if (deal) return { act: "buy", quest: quest.id, ...deal };
  }
  return undefined;
}

/** Gives away only what lies in the bag: nothing is hunted or bought for an exchange. */
function exchangeJobs(now: Situation, data: AutoData, open: ReadonlyMap<number, Progress>): readonly Job[] {
  return Object.entries(data.exchanges).flatMap(([key, [item, color, points]]): readonly Job[] => {
    const [quest, rule] = [Number(key), data.quests[key]];
    if (!rule || now.skipped.has(quest) || now.points < points || now.materialsOf(item, color) < 1) return [];
    const taken = open.get(quest);
    const npc = taken ? rule[9] : rule[8];
    const map = data.people[npc]?.[0];
    if (map === undefined || !now.reach.has(map)) return [];
    if (taken) return taken.state === QuestState.done ? [{ act: "finish", quest, npc, map }] : [];
    return !now.done.has(quest) && mayTake(rule, now.self, now.done, now.countOf) ? [{ act: "take", quest, npc, map }] : [];
  });
}
/** Whether a quest of the board can be played to its end from here. */
export function canPlay(id: number, data: AutoData, hunts: Hunts, now: Situation): boolean {
  const [rule, needs] = [data.quests[id], data.needs[id]];
  if (!rule || !needs || now.skipped.has(id)) return false;
  const quest = (state: number, steps: readonly QuestStep[]): Work => ({ id, state, npc: rule[9], steps });
  return workOn(quest(QuestState.done, []), data, hunts, now) !== undefined
    && needs.every(([kind, target, need]) => workOn(quest(QuestState.taken, [{ kind, target, done: 0, need }]), data, hunts, now) !== undefined);
}

/** Hand in first, then go on with what is open, then take something new. The chosen order of programs comes before that, and short ways come first. */
export function nextJob(now: Situation, data: AutoData, hunts: Hunts): Job | undefined {
  const { reach, skipped, closed, done, self, countOf } = now;
  const open = new Map(now.quests.map((quest) => [quest.id, quest]));
  const nearest = (jobs: readonly Job[]): Job | undefined => [...jobs].sort((one, two) => reach.get(one.map)!.steps - reach.get(two.map)!.steps || one.quest - two.quest)[0];
  const placeOf = (npc: number): number | undefined => { const place = data.people[npc]?.[0]; return place !== undefined && reach.has(place) ? place : undefined; };
  for (const program of now.programs) {
    if (program === "dungeons") {
      const job = dungeonJob(now, data);
      if (job) return job;
      continue;
    }
    const bosses = Bosses[program];
    if (bosses !== undefined) {
      if (closed.has(bosses)) continue;
      return { act: "handbook", quest: bosses, map: now.map };
    }
    const height = Climbs[program];
    if (height !== undefined) {
      const climb = program as Climb;
      const door = doorOf(climb, now.map);
      if (closed.has(height) || !mayClimb(climb, numberOf(self, "level")) || !reach.has(door)) continue;
      return { act: "climb", climb, quest: height, map: door };
    }
    if (program === "exchange") {
      const jobs = exchangeJobs(now, data, open);
      const job = nearest(jobs.filter(({ act }) => act === "finish")) ?? nearest(jobs);
      if (job) return job;
      continue;
    }
    const [loop, types] = [Loops[program], STORIES[program]];
    const belongs = (id: number): boolean => (loop === undefined ? types!.includes(data.quests[id]?.[0] ?? 0) : data.rounds[id] === loop);
    const mine = [...open.values()].filter(({ id }) => belongs(id));
    const jobs = mine.filter(({ id }) => !skipped.has(id)).flatMap((quest) => workOn(quest, data, hunts, now) ?? []);
    const job = nearest(jobs.filter(({ act }) => act === "finish")) ?? nearest(jobs);
    if (job) return job;
    if (loop !== undefined) {
      const [npc, , least, most] = data.loops[loop] ?? [0, 0, Infinity, 0];
      const [level, place] = [numberOf(self, "level"), placeOf(npc)];
      if (mine.length > 0 || closed.has(loop) || level < least || level > most || place === undefined) continue;
      return { act: "loop", quest: loop, npc, map: place };
    }
    if (program === "board") {
      if (closed.has(THE_BOARD)) continue;
      return { act: "board", quest: THE_BOARD, map: now.map };
    }
    const first = nearest(Object.entries(data.quests).flatMap(([key, rule]): readonly Job[] => {
      const [quest, place] = [Number(key), placeOf(rule[8])];
      if (!types!.includes(rule[0]) || open.has(quest) || done.has(quest) || skipped.has(quest) || place === undefined) return [];
      return mayTake(rule, self, done, countOf) ? [{ act: "take", quest, npc: rule[8], map: place }] : [];
    }));
    if (first) return first;
  }
  return undefined;
}
