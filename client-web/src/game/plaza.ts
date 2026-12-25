/** "Quảng Trường Kỳ Thạch": a row of coloured stones that rolls along a spiral. The server counts the same way (gemplaza/queue.go), so every step here must stay equal to it. */
import { dict, listOf } from "./battle.ts";
import type { Value } from "../net/channel.ts";
import type { Kinds, Spot } from "./field.ts";

export interface PlazaData { readonly points: readonly Spot[]; readonly kinds: Kinds; readonly rules: string; readonly picture: string }
export interface Stone { readonly id: number; readonly order: number; readonly kind: number; readonly isDead: boolean }
export type Row = readonly (Stone | undefined)[];
export interface Points { readonly total: number; readonly beaten: number; readonly chained: number; readonly longest: number }
export interface Member { readonly id: number; readonly name: string }
export interface Plaza { readonly row: Row; /** Stones that wait to roll in, the last one first. */ readonly waiting: readonly Stone[]; readonly points: Points; readonly isOver: boolean; readonly leader: number; readonly members: readonly Member[] }
export interface Placed { readonly rank: number; readonly leader: string; readonly score: number }

export const [CHEST, MINE] = [2096, 2097];
/** Red, yellow, green and blue in the order of the menu, with the number the server knows. */
export const COLORS = [["Đỏ", 0], ["Vàng", 1], ["Lục", 3], ["Lam", 2]] as const;
const [WAITING, ROLLING, REAP, LAST, OVER] = [20, 10, 3, 84, 2];
const DOTS = 10;

export function stoneOf(value: Value): Stone {
  const { index, sortId, npcId, isDead } = dict(value);
  return { id: Number(index), order: Number(sortId), kind: Number(npcId), isDead: Boolean(isDead) };
}
const membersOf = (value: Value | undefined): readonly Member[] => listOf(value ?? null).map((one) => ({ id: Number(dict(one).cid), name: String(dict(one).name ?? "") }));
export function plazaOf(value: Value): Plaza {
  const about = dict(value);
  const stones = dict(about.hulaData);
  return {
    row: listOf(stones.queue).map(stoneOf), waiting: listOf(stones.pre).map(stoneOf), isOver: Number(about.state) >= OVER, leader: Number(about.leaderId) || 0, members: membersOf(about.membersArr),
    points: { total: Number(about.score) || 0, beaten: Number(about.battleScore) || 0, chained: Number(about.comboScore) || 0, longest: Number(about.maxComboNum) || 0 },
  };
}
/** Teams with the same score share a rank. */
export function placedTeams(value: Value | undefined): readonly Placed[] {
  const teams = listOf(value ?? null).map(dict);
  return teams.map((team) => {
    const score = Number(team.score) || 0;
    return { rank: teams.findIndex((one) => (Number(one.score) || 0) === score) + 1, leader: membersOf(team.members).find(({ id }) => id === Number(team.leaderId))?.name ?? "", score };
  });
}

const spotAt = (data: PlazaData, index: number): Spot => { const [x, y] = data.points[Math.min(Math.max(index, 0), data.points.length - 1)]!; return [x * DOTS, y * DOTS]; };
export const waitingSpot = (data: PlazaData, index: number): Spot => spotAt(data, index);
/** Place of a stone in the row. A row that is too long is counted from the end of the way. */
export const rowSpot = (data: PlazaData, index: number, length: number): Spot => spotAt(data, length <= LAST + 1 ? index + WAITING : data.points.length - length + index);
/** All corners from one place of the row to another. The waiting ones have places below zero. */
export function routeOf(data: PlazaData, from: number, to: number): readonly Spot[] {
  const step = Math.sign(to - from);
  return Array.from({ length: Math.abs(to - from) }, (_, index) => spotAt(data, from + step * (index + 1) + WAITING));
}
/** New stones stand before the row, and dead ones leave a gap. */
export function rollIn({ row, waiting }: Pick<Plaza, "row" | "waiting">): Row {
  return [...waiting.slice(-ROLLING), ...row].map((stone) => (stone?.isDead ? undefined : stone));
}
export const packed = (row: Row): readonly Stone[] => row.filter((stone) => stone !== undefined);
export const reachesEnd = (row: Row): boolean => packed(row).length > LAST;

interface Reaped { readonly row: Row; readonly gone: readonly Stone[]; readonly earned: number }
/** Three or more of a colour that meet over a gap go away. The first stone of the row is not counted, as in the original. */
export function reap(row: Row, chain: number): Reaped {
  let [kind, count, gaps, hasGap, hasMet, earned] = [0, 0, 0, false, false, 0];
  const taken = new Set<number>();
  const close = (end: number): void => {
    if (count < REAP || !hasMet) return;
    earned += count + count * chain;
    for (let index = end - 1; index > end - 1 - count - gaps; index -= 1) taken.add(index);
  };
  row.forEach((stone, index) => {
    if (!stone) { if (kind !== 0) { hasGap = true; gaps += 1; } return; }
    if (kind === 0) { kind = stone.kind; return; }
    if (kind === stone.kind) { count += 1; hasMet ||= hasGap; return; }
    close(index);
    [kind, count, gaps, hasGap, hasMet] = [stone.kind, 1, 0, false, false];
  });
  close(row.length);
  return { row: row.map((stone, index) => (taken.has(index) ? undefined : stone)), gone: packed(row.filter((_, index) => taken.has(index))), earned };
}
/** A beaten stone. A mine takes the mines beside it along, and the first other stone on each side. */
export function beat(row: Row, id: number): Reaped {
  const at = row.findIndex((stone) => stone?.id === id && !stone.isDead);
  if (at < 0) return { row, gone: [], earned: 0 };
  const hit = new Set([at]);
  if (row[at]!.kind === MINE) for (const step of [-1, 1]) for (let index = at + step; row[index]; index += step) {
    const stone = row[index]!;
    if (!stone.isDead) hit.add(index);
    if (stone.kind !== MINE || stone.isDead) break;
  }
  return { row: row.map((stone, index) => (stone && hit.has(index) ? { ...stone, isDead: true } : stone)), gone: packed(row.filter((_, index) => hit.has(index))), earned: hit.size };
}
