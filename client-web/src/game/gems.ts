/** The gems of "Đại Tiêu Trừ": a board of nine by nine under nine hidden rows, which fall in from above. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";

export interface GameRules { readonly contest: string; readonly sweeps: string }
export interface Gem { readonly kind: number; readonly isBomb: boolean; readonly isTwice: boolean }
export type Board = readonly Gem[];
export interface Burst { readonly board: Board; readonly score: number; readonly removed: readonly number[] }
export interface Round { readonly left: number; readonly score: number; readonly board: Board }

export const [ACROSS, HIDDEN, ROWS, LINE] = [9, 9, 18, 3];
/** The first gem one can see. */
export const FIRST = ACROSS * HIDDEN;
export const STARS: readonly number[] = [800, 1100, 1380];

const gemOf = (value: Value): Gem => { const { type, bomb, num } = dict(value ?? null); return { kind: Number(type), isBomb: bomb === true, isTwice: Number(num) === 2 }; };
export const boardOf = (value: Value | undefined): Board => listOf(value ?? null).map(gemOf);
export function roundOf(value: Value | undefined): Round | undefined {
  const { leftNum, score, data } = dict(value ?? null);
  const board = boardOf(data);
  return board.length === ACROSS * ROWS ? { left: Number(leftNum) || 0, score: Number(score) || 0, board } : undefined;
}
export const burstsOf = (value: Value | undefined): readonly Burst[] => listOf(value ?? null).map((step) => {
  const { data, score, remove } = dict(step);
  return { board: boardOf(data), score: Number(score) || 0, removed: listOf(remove ?? null).map(Number) };
});
export const areBeside = (one: number, two: number): boolean => Math.abs(one - two) === ACROSS || (Math.abs(one - two) === 1 && Math.floor(one / ACROSS) === Math.floor(two / ACROSS));
export const swapped = (board: Board, one: number, two: number): Board => board.map((gem, at) => (at === one ? board[two]! : at === two ? board[one]! : gem));

/** Three of a colour in a line through this place. The lowest hidden row counts for upright lines, as in the original. */
export function isLined(board: Board, at: number): boolean {
  const { kind } = board[at]!;
  const run = (step: number, isInside: (cell: number) => boolean): number => {
    let count = 0;
    for (let cell = at + step; isInside(cell) && board[cell]!.kind === kind; cell += step) count++;
    return count;
  };
  const row = Math.floor(at / ACROSS);
  const isInRow = (cell: number): boolean => Math.floor(cell / ACROSS) === row;
  const isInColumn = (cell: number): boolean => cell >= FIRST - ACROSS && cell < board.length;
  return 1 + run(-1, isInRow) + run(1, isInRow) >= LINE || 1 + run(-ACROSS, isInColumn) + run(ACROSS, isInColumn) >= LINE;
}
/** Where each gem of the board goes when the burst ones are gone: [from, to]. */
export function falls(removed: readonly number[]): readonly (readonly [from: number, to: number])[] {
  const gone = new Set(removed);
  return Array.from({ length: ACROSS }, (_, column) => {
    const cells = Array.from({ length: ROWS }, (_, row) => (ROWS - 1 - row) * ACROSS + column);
    const staying = cells.filter((cell) => !gone.has(cell));
    return staying.map((cell, index) => [cell, cells[index]!] as const).filter(([from, to]) => from !== to);
  }).flat();
}
/** How many stars the score has reached, and how full the bar is. */
export const starsOf = (score: number): number => STARS.filter((need) => score >= need).length;
export const filledOf = (score: number): number => Math.min(1, Math.max(0, score / STARS.at(-1)!));
