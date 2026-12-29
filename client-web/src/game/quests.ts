/** The quests in progress, and the way from map to map to the place where one goes on. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";
import { plain, QuestState } from "./talk.ts";

export const Step = { kill: 1, collect: 2, pet: 8 } as const;
export interface QuestStep { readonly kind: number; readonly target: number; readonly done: number; readonly need: number }
export interface Spot { readonly map: number; readonly x: number; readonly y: number }
export interface Progress { readonly id: number; readonly name: string; readonly state: number; readonly npc: number; readonly npcName: string; readonly steps: readonly QuestStep[]; readonly spot: Spot | undefined; readonly color?: number; /** When it was taken, in seconds. */ readonly since?: number; /** How often it was done before. */ readonly times?: number }

/** One way out of a map. A few lead through an NPC instead of a gate. */
export type Way = readonly [id: number, to: number, x: number, y: number, npc: 0 | 1];
export type Ways = Readonly<Record<string, readonly Way[]>>;

export function progressOf(value: Value): Progress {
  const whole = dict(value);
  const about: Readonly<Record<string, Value>> = "d" in whole ? { ...dict(whole.d), qid: whole.qid ?? 0 } : whole;
  const [data, pos] = [dict(about.data), dict(about.pos)];
  const npc = Number(data.finishNpc ?? 0);
  return {
    id: Number(about.qid), name: plain(data.name), state: Number(about.state ?? QuestState.taken), npc, npcName: plain(about.fName), ...(Number(about.c) > 0 ? { color: Number(about.c) } : {}),
    ...(Number(about.takeDate) > 0 ? { since: Number(about.takeDate) } : {}), ...(about.clsData === undefined ? {} : { times: Number(dict(about.clsData).num ?? 0) }),
    steps: listOf(about.objectives).map(dict).map(({ type, target, current, required }) => ({ kind: Number(type), target: Number(target), done: Math.min(Number(current), Number(required)), need: Number(required) })),
    /** Without an NPC the server fills in a place that means nothing. */
    spot: about.fName === undefined ? undefined : { map: Number(pos.map), x: Number(pos.x), y: Number(pos.y) },
  };
}
/** Quests to hand in first, then by number. */
export const sorted = (all: Iterable<Progress>): readonly Progress[] => [...all].sort((one, two) => two.state - one.state || one.id - two.id);

/** Every map that can be reached on foot, the nearest first. */
export function mapsAround(ways: Ways, from: number): readonly { readonly map: number; readonly maps: number }[] {
  const seen = new Map([[from, 0]]);
  for (const [map, maps] of seen) for (const [, to] of ways[map] ?? []) if (!seen.has(to)) seen.set(to, maps + 1);
  return [...seen].slice(1).map(([map, maps]) => ({ map, maps }));
}
/** The first way to take, and how many maps lie ahead. Nothing if no road leads there. */
export function wayTo(ways: Ways, from: number, to: number): { readonly way: Way; readonly maps: number } | undefined {
  const seen = new Set([from]);
  let edge: readonly { readonly map: number; readonly first: Way | undefined }[] = [{ map: from, first: undefined }];
  for (let maps = 1; edge.length > 0; maps += 1) {
    const next: { readonly map: number; readonly first: Way }[] = [];
    for (const { map, first } of edge) for (const way of ways[map] ?? []) {
      if (seen.has(way[1])) continue;
      seen.add(way[1]);
      if (way[1] === to) return { way: first ?? way, maps };
      next.push({ map: way[1], first: first ?? way });
    }
    edge = next;
  }
  return undefined;
}
/** The closest of several maps. */
export function nearest(ways: Ways, from: number, maps: readonly number[]): number | undefined {
  if (maps.includes(from)) return from;
  return maps.flatMap((map) => { const found = wayTo(ways, from, map); return found ? [{ map, far: found.maps }] : []; }).sort((one, two) => one.far - two.far)[0]?.map;
}
