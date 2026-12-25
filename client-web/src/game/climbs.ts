/** Places one climbs floor by floor: the phantom tower, the endless corridor and the training grounds. Which floor comes next, and whether the player is strong enough for it. */
import { dict, type Dict } from "./battle.ts";
import type { Value } from "../net/channel.ts";

export type Climb = "tower" | "corridor" | "trials";
export const CLIMBS: Readonly<Record<Climb, { readonly least: number; readonly floors: number; /** The level of the monsters, as the server sets it. */ readonly levelOf: (floor: number) => number }>> = {
  tower: { least: 60, floors: 400, levelOf: (floor) => 60 + Math.floor((floor - 1) / 3) },
  corridor: { least: 80, floors: 11, levelOf: (floor) => 80 + (floor - 1) * 8 },
  trials: { least: 130, floors: 5, levelOf: (floor) => 120 + floor * 10 },
};
const [FIRST_ROOM, ROOMS, FIRST_GUARD] = [79, 8, 2301];
/** Where a climb begins, and what is chosen there. */
export const Tower = { city: 38, hall: 515, porter: 1135, keeper: 1136, enter: "hmt_tele_515_1135", fight: "hmt_trans_252_1136", ask: "hmt_tower_info_1136", leave: "hmt_exit_1136" } as const;
export const Corridor = { city: 30, gate: 2309, enter: "hlvt_resume", fight: "hlvt_fight", ask: "hlvt_cleared", next: "hlvt_next", leave: "hlvt_old_city", award: "hlvt_award" } as const;
export const isRoom = (map: number): boolean => map >= FIRST_ROOM && map < FIRST_ROOM + ROOMS;
export const roomOf = (floor: number): number => FIRST_ROOM + (floor - 1) % ROOMS;
export const guardOf = (room: number): number => FIRST_GUARD + room - FIRST_ROOM;

export const mayClimb = (climb: Climb, level: number): boolean => level >= CLIMBS[climb].least;
/** The floor after the beaten ones, unless its monsters are above the player. */
export function nextFloor(climb: Climb, beaten: number, level: number): number | undefined {
  const { floors, levelOf } = CLIMBS[climb];
  const floor = beaten + 1;
  return floor <= floors && levelOf(floor) <= level ? floor : undefined;
}
/** The keepers tell the beaten floors in words: "Số tầng đã khiêu chiến: 12", "Tiến độ khiêu chiến : Tầng 3". */
export function beatenIn(words: string): number | undefined {
  const found = /khiêu chiến\s*:\s*(?:Tầng\s*)?(\d+)/.exec(words)?.[1];
  return found === undefined ? undefined : Number(found);
}

export interface Trials { readonly left: number; readonly passed: Dict; readonly taken: Dict }
export function trialsOf(answer: Value | undefined): Trials {
  const { m, n, kt, a } = dict(answer);
  return { left: Number(m ?? 0) - Number(n ?? 0), passed: dict(kt), taken: dict(a) };
}
/** A floor opens once the one before was passed. A new floor comes before one that was passed already. */
export function nextTrial({ left, passed }: Trials, level: number): number | undefined {
  if (left <= 0) return undefined;
  const { floors, levelOf } = CLIMBS.trials;
  const open = Array.from({ length: floors }, (_, index) => index + 1).filter((floor) => levelOf(floor) <= level && (floor === 1 || passed[floor] || passed[floor - 1]));
  return open.at(-1);
}
/** First rewards that were earned and not taken yet. */
export const owedOf = ({ passed, taken }: Trials): readonly number[] => Object.keys(passed).filter((floor) => passed[floor] && !taken[floor]).map(Number);
