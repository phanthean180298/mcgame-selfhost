/** "Tiêu trừ khoái lạc": a field of 6 x 6 monsters with others waiting at the four sides, and what changes from one state to the next. */
import { dict, listOf, type Dict } from "./battle.ts";
import type { Value } from "../net/channel.ts";
import type { Kinds, Piece, Spot } from "./field.ts";

export interface TripleData {
  /** Places by row and column. */
  readonly inside: readonly (readonly Spot[])[];
  /** Waiting places by the direction in which the monsters walk in. From above and below by depth and column, from the sides by row and depth. */
  readonly sides: Readonly<Record<string, readonly (readonly Spot[])[]>>;
  readonly kinds: Kinds;
  readonly rules: string;
}
export const Direction = { down: 1, right: 3, up: 5, left: 7 } as const;
const [SIDE, DEPTH] = [6, 2];
const DIRECTIONS = 8;
/** The numbers written on the ground of the map. */
const GROUND: Readonly<Record<number, number>> = { 1: 1, 3: 4, 5: 3, 7: 2 };

export interface Turn { readonly direction: number; readonly after: number; readonly kind: number; readonly left: number }
/** Kinds of turning the player can order. */
export const TURNS = [[1, "Giờ thuận"], [3, "Giờ nghịch"], [2, "Nghịch đảo"], [4, "Giảm số lần"]] as const;
const QUARTERS: Readonly<Record<number, number>> = { 1: 6, 2: 4, 3: 2 };
/** The order of the turns while nobody chooses one. */
const BY_THEMSELVES = [1, 1, 2, 3, 3];

export function turnOf(value: Dict): Turn {
  const kind = Number(value.turnType) || BY_THEMSELVES[(Number(value.turnTime) || 0) % BY_THEMSELVES.length]!;
  return { direction: Number(value.npcDir) || Direction.down, after: Number(value.turnAfter) || 0, kind, left: Number(value.turnChance) || 0 };
}
/** The number on the ground the monsters go to after the next turn. */
export const aimOf = ({ direction, kind }: Turn): number => GROUND[(direction + (QUARTERS[kind] ?? 0)) % DIRECTIONS] ?? 0;
export const turnName = (kind: number): string => TURNS.find(([one]) => one === kind)?.[1] ?? "";

export interface Monster extends Piece { readonly row: number; readonly column: number; readonly inside: boolean; readonly busy: boolean }
export type Field = ReadonlyMap<number, Monster>;

function monsterOf(value: Value, data: TripleData, at: Spot | undefined, inside: boolean): Monster | undefined {
  const about = dict(value);
  const kind = data.kinds[String(about.npcId)];
  if (!kind || !at) return undefined;
  return { id: Number(about.instId), kind: Number(about.npcId), name: `${kind.name}${about.index ?? ""}`, at, sign: Number(about.specType) || 0, row: Number(about.xpos), column: Number(about.ypos), inside, busy: Boolean(about.isLockUp) };
}
export const insideOf = (value: Value, data: TripleData): Monster | undefined => monsterOf(value, data, data.inside[Number(dict(value).xpos)]?.[Number(dict(value).ypos)], true);
/** Rows and columns arrive as numbered objects, or as lists when none is missing. */
const numbered = (value: Value | undefined): readonly (readonly [number, Value])[] => Object.entries(value && typeof value === "object" ? value : {}).map(([key, one]) => [Number(key), one as Value] as const);

export function fieldOf(state: Dict, data: TripleData): Field {
  const inside = listOf(state.instDict).map((one) => insideOf(one, data));
  const sides = [[Direction.down, state.topDict], [Direction.up, state.bottomDict], [Direction.right, state.leftDict], [Direction.left, state.rightDict]] as const;
  const waiting = sides.flatMap(([direction, rows]) => numbered(rows).flatMap(([outer, row]) => numbered(row).map(([inner, one]) => monsterOf(one, data, data.sides[direction]?.[outer]?.[inner], false))));
  return new Map([...waiting, ...inside].filter((one) => one !== undefined).map((one) => [one.id, one]));
}
/** Where new monsters come into sight: the farthest place of the line they walk along. */
export function doorOf({ at, row, column, inside }: Monster, direction: number, data: TripleData): Spot {
  if (!inside) return farthest(at, direction, data);
  const side = data.sides[direction];
  return (direction === Direction.down || direction === Direction.up ? side?.[DEPTH]?.[column] : side?.[row]?.[DEPTH]) ?? at;
}
function farthest(at: Spot, direction: number, data: TripleData): Spot {
  const side = data.sides[direction] ?? [];
  const lines = direction === Direction.down || direction === Direction.up ? Array.from({ length: SIDE }, (_, column) => side.map((row) => row[column]!)) : side;
  return lines.find((line) => line.some(([x, y]) => x === at[0] && y === at[1]))?.[DEPTH] ?? at;
}
export interface Change { readonly gone: readonly Monster[]; readonly moved: readonly Monster[]; readonly come: readonly Monster[] }
export function changeOf(before: Field, after: Field): Change {
  const all = [...after.values()];
  return {
    gone: [...before.values()].filter(({ id }) => !after.has(id)),
    moved: all.filter(({ id, at }) => { const old = before.get(id); return old !== undefined && (old.at[0] !== at[0] || old.at[1] !== at[1]); }),
    come: all.filter(({ id }) => !before.has(id)),
  };
}
/** Whom a monster can change places with. */
export function besides(field: Field, id: number): readonly Monster[] {
  const one = field.get(id);
  if (!one?.inside) return [];
  return [[0, -1], [0, 1], [-1, 0], [1, 0]].flatMap(([row, column]) => [...field.values()].filter((other) => other.inside && !other.busy && other.row === one.row + row! && other.column === one.column + column!));
}
export interface Placed { readonly leader: string; readonly name: string; readonly people: number; readonly score: number }
export const placedOf = (value: Value): readonly Placed[] => listOf(value).map((one) => { const about = dict(one); return { leader: String(about.leaderId ?? ""), name: String(about.leader ?? ""), people: Number(about.member) || 0, score: Number(about.score) || 0 }; });
