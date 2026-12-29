/** The eight games of "Đại Tiệc Pháp Thuật". Each is played once a day; the server keeps every board, so a game goes on where it was left. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";

export type Cells = readonly (readonly number[])[];
export type Lane = Readonly<Record<string, number>>;
export interface FairData {
  readonly tabs: readonly string[]; readonly prizes: readonly (readonly number[])[]; readonly tracks: readonly (readonly Lane[])[];
  readonly rules: { readonly gems: string; readonly pipes: string; readonly horse: string; readonly pairs: string; readonly slide: string; readonly farm: string; readonly stones: string; readonly cube: string };
}
const numbers = (value: Value | undefined): readonly number[] => listOf(value ?? null).map(Number);
const count = (value: Value | undefined): number => Number(value) || 0;

export interface Pairs { readonly isOpen: boolean; readonly left: number; readonly score: number; readonly cards: readonly { readonly kind: number; readonly isShown: boolean }[] }
export function pairsOf(value: Value | undefined): Pairs {
  const { flag, times, score, data } = dict(value ?? null);
  return { isOpen: flag === true, left: count(times), score: count(score), cards: listOf(data ?? null).map((card) => { const { n, f } = dict(card); return { kind: Number(n), isShown: Number(f) === 1 }; }) };
}

export interface Slide { readonly isOpen: boolean; readonly left: number; readonly score: number; readonly tiles: readonly number[] }
export const [SIDE, CROWN] = [3, 8];
export function slideOf(value: Value | undefined): Slide {
  const { flag, times, score, data } = dict(value ?? null);
  return { isOpen: flag === true, left: count(times), score: count(score), tiles: numbers(data) };
}
/** Only a tile beside the crown can slide. */
export function canSlide(tiles: readonly number[], place: number): boolean {
  const crown = tiles.indexOf(CROWN);
  return Math.abs((place % SIDE) - (crown % SIDE)) + Math.abs(Math.floor(place / SIDE) - Math.floor(crown / SIDE)) === 1;
}

export interface Stones { readonly kinds: readonly number[]; readonly target: number; readonly weight: number; readonly isSeen: boolean; readonly isOpen: boolean; readonly count: number; readonly left: number; readonly total: number; readonly score: number }
export function stonesOf(value: Value | undefined): Stones {
  const all = dict(value ?? null);
  return { kinds: numbers(all.steelyardArr), target: count(all.targetWeight), weight: count(all.steelyardWeight), isSeen: all.openFlag === true, isOpen: Number(all.state) === 1, count: count(all.stoneNum), left: count(all.lastNum), total: count(all.totalNum), score: count(all.score) };
}
const [HIDES_ONE, HIDES_TWO] = [2000, 2500];
/** The scale hides the last figures when the weight comes near the goal, unless one pays to look. */
export function weightWords({ weight, isSeen, isOpen }: Stones): string {
  const hidden = isSeen || !isOpen || weight < HIDES_ONE ? 0 : weight < HIDES_TWO ? 1 : 2;
  const words = isSeen || !isOpen ? String(weight) : String(weight).padStart(4, "0");
  return words.slice(0, words.length - hidden) + "*".repeat(hidden);
}

export interface Cube { readonly left: number; readonly total: number; readonly isOpen: boolean; readonly score: number; readonly spare: number; readonly middle: Cells; readonly sides: { readonly left: Cells; readonly right: Cells; readonly top: Cells; readonly bottom: Cells } }
export function cubeOf(value: Value | undefined): Cube {
  const all = dict(value ?? null);
  const face = (side: Value | undefined): Cells => listOf(side ?? null).map((row) => numbers(row));
  return { left: count(all.lastNum), total: count(all.totalNum), isOpen: Number(all.state) === 1, score: count(all.score), spare: count(all.replaceCube), middle: face(all.middle), sides: { left: face(all.left), right: face(all.right), top: face(all.top), bottom: face(all.bottom) } };
}
export const [ROW, COLUMN] = [0, 1];
/** The five cells that pass through the middle when a line turns: one before, the three of the middle, one after. */
export function passing({ middle, sides }: Cube, kind: number, line: number): readonly number[] {
  if (kind === ROW) return [sides.left[line]![SIDE - 1]!, ...middle[line]!, sides.right[line]![0]!];
  return [sides.top[SIDE - 1]![line]!, ...middle.map((row) => row[line]!), sides.bottom[0]![line]!];
}

export interface Farm { readonly map: Cells; readonly facing: number; readonly row: number; readonly column: number; readonly left: number; readonly total: number; readonly score: number }
export const [CARROT, ROCK, REACHED] = [1, 2, 3];
export function farmOf(value: Value | undefined): Farm {
  const all = dict(value ?? null);
  const [row = 0, column = 0] = numbers(all.pos);
  return { map: listOf(all.map ?? null).map((line) => numbers(line)), facing: count(all.dir), row, column, left: count(all.lastNum), total: count(all.totalNum), score: count(all.score) };
}

export interface Pipe { readonly kind: number; readonly isWet: boolean }
export interface Pipes { readonly isOpen: boolean; readonly next: number; readonly cells: readonly Pipe[]; readonly score: number }
export const EMPTY = -1;
/** The water comes in here: this pipe cannot be changed. */
export const SOURCE = 3;
export const PIPES_ACROSS = 6;
export const pipeCells = (value: Value | undefined): readonly Pipe[] => listOf(value ?? null).map((cell) => { const { type, covered } = dict(cell); return { kind: Number(type), isWet: covered === true }; });
export function pipesOf(value: Value | undefined): Pipes {
  const { flag, data } = dict(value ?? null);
  const all = dict(data ?? null);
  return { isOpen: flag === true, next: numbers(all.queue)[0] ?? EMPTY, cells: pipeCells(all.data), score: count(all.score) };
}

export interface Horse { readonly track: number; readonly cell: number; readonly lane: number; readonly speed: number; readonly rounds: number; readonly isOver: boolean; readonly isPaid: boolean; readonly score: number; readonly eaten: Eaten }
export type Eaten = readonly ReadonlySet<number>[];
export interface HorseStep { readonly kind: number; readonly cells: number; readonly from: number; readonly to: number; readonly speed: number; readonly isStone: boolean; readonly isPit: boolean; readonly isRadish: boolean }
export const [GOAL, LANES, STONE, PIT, RADISH] = [102, 3, 1, 2, 3];
export const [UP, DOWN, FASTER, SLOWER, JUMP, FLIGHT] = [1, 2, 3, 4, 5, 6];
export const eatenOf = (value: Value | undefined): Eaten => { const lanes = dict(value ?? null); return Array.from({ length: LANES }, (_, at) => new Set(Object.keys(dict(lanes[at + 1] ?? null)).map(Number))); };
export const isOver = (state: Value | undefined): boolean => Number(state) === 2;
export function horseOf(value: Value | undefined): Horse {
  const { flag, data } = dict(value ?? null);
  const all = dict(data ?? null);
  return { track: count(all.type), cell: Math.min(GOAL, count(all.index)), lane: count(all.line), speed: count(all.speed) || 1, rounds: count(all.step), isOver: isOver(all.state), isPaid: flag !== true, score: count(all.score), eaten: eatenOf(all.eats) };
}
export const horseSteps = (value: Value | undefined): readonly HorseStep[] => listOf(value ?? null).map((step) => {
  const all = dict(step);
  return { kind: Number(all.type), cells: count(all.num), from: count(all.line1), to: count(all.line2), speed: count(all.speed2) || 1, isStone: all.mc_stone === true, isPit: all.mc_pit === true, isRadish: all.mc_radish === true };
});
