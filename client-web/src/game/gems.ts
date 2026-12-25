/** The gems of "Đại Tiêu Trừ" (nine by nine) and of "Thuật Sĩ Giả Kim" (six by six). As many hidden rows lie above and fall in. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";

export interface GameRules { readonly contest: string; readonly sweeps: string }
export interface Gem { readonly kind: number; readonly isBomb: boolean; readonly isTwice: boolean }
export type Board = readonly Gem[];
export interface Burst { readonly board: Board; readonly score: number; readonly removed: readonly number[] }
export interface Round { readonly left: number; readonly score: number; readonly board: Board }

/** A board: gems in a row, rows in all, and how many of them are hidden at the top. */
export interface Field { readonly across: number; readonly rows: number; readonly hidden: number }
export const CONTEST: Field = { across: 9, rows: 18, hidden: 9 };
export const ALCHEMIST: Field = { across: 6, rows: 12, hidden: 6 };
const LINE = 3;
/** The first gem one can see. */
export const firstOf = ({ across, hidden }: Field): number => across * hidden;
export const STARS: readonly number[] = [800, 1100, 1380];

const gemOf = (value: Value): Gem => { const { type, bomb, num } = dict(value ?? null); return { kind: Number(type), isBomb: bomb === true, isTwice: Number(num) === 2 }; };
export const boardOf = (value: Value | undefined): Board => listOf(value ?? null).map(gemOf);
export function roundOf(value: Value | undefined, field = CONTEST): Round | undefined {
  const { leftNum, score, data } = dict(value ?? null);
  const board = boardOf(data);
  return board.length === field.across * field.rows ? { left: Number(leftNum) || 0, score: Number(score) || 0, board } : undefined;
}
export const burstsOf = (value: Value | undefined): readonly Burst[] => listOf(value ?? null).map((step) => {
  const { data, score, remove } = dict(step);
  return { board: boardOf(data), score: Number(score) || 0, removed: listOf(remove ?? null).map(Number) };
});
export const areBeside = (one: number, two: number, { across } = CONTEST): boolean => Math.abs(one - two) === across || (Math.abs(one - two) === 1 && Math.floor(one / across) === Math.floor(two / across));
export const swapped = (board: Board, one: number, two: number): Board => board.map((gem, at) => (at === one ? board[two]! : at === two ? board[one]! : gem));

/** Three of a colour in a line through this place. The lowest hidden row counts for upright lines, as in the original. */
export function isLined(board: Board, at: number, field = CONTEST): boolean {
  const { across } = field;
  const { kind } = board[at]!;
  const run = (step: number, isInside: (cell: number) => boolean): number => {
    let count = 0;
    for (let cell = at + step; isInside(cell) && board[cell]!.kind === kind; cell += step) count++;
    return count;
  };
  const row = Math.floor(at / across);
  const isInRow = (cell: number): boolean => Math.floor(cell / across) === row;
  const isInColumn = (cell: number): boolean => cell >= firstOf(field) - across && cell < board.length;
  return 1 + run(-1, isInRow) + run(1, isInRow) >= LINE || 1 + run(-across, isInColumn) + run(across, isInColumn) >= LINE;
}
/** Where each gem of the board goes when the burst ones are gone: [from, to]. */
export function falls(removed: readonly number[], { across, rows } = CONTEST): readonly (readonly [from: number, to: number])[] {
  const gone = new Set(removed);
  return Array.from({ length: across }, (_, column) => {
    const cells = Array.from({ length: rows }, (_, row) => (rows - 1 - row) * across + column);
    const staying = cells.filter((cell) => !gone.has(cell));
    return staying.map((cell, index) => [cell, cells[index]!] as const).filter(([from, to]) => from !== to);
  }).flat();
}
/** How many stars the score has reached, and how full the bar is. */
export const starsOf = (score: number): number => STARS.filter((need) => score >= need).length;
export const filledOf = (score: number): number => Math.min(1, Math.max(0, score / STARS.at(-1)!));
