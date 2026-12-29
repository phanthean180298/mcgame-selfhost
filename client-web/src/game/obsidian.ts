/** "Hắc Diệu Thạch Trận": ten figures of triangles in two stages, one open after the other. Three lit corners light a triangle. */
import { dict, listOf } from "./battle.ts";
import type { Bonus } from "./items.ts";
import type { Session } from "./session.ts";
import type { Value } from "../net/channel.ts";

/** A corner stands at its place and costs stones, or gold when the stones are short. The first corner is free. */
export type Corner = readonly [left: number, top: number, stones: number, gold: number];
/** A line of the figure: its way (level, falling or rising) and its place. */
export type Stroke = readonly [way: number, left: number, top: number];
/** The shape is a row of the picture with all triangles. */
export interface Area { readonly corners: readonly number[]; readonly gives: readonly Bonus[]; readonly shape: number; readonly at: readonly [left: number, top: number] }
export interface FigureData { readonly corners: readonly Corner[]; readonly lines: readonly (readonly number[])[]; readonly strokes: readonly Stroke[]; readonly areas: readonly Area[]; readonly sign: readonly [left: number, top: number]; readonly whole: readonly Bonus[] }
export interface ObsidianData { readonly figures: readonly FigureData[]; readonly rules: string }
/** The figure that is being lit, from 0; with all done it stands behind the last one. */
export interface Obsidian { readonly figure: number; readonly lit: ReadonlySet<number>; readonly gains: Readonly<Record<string, number>>; readonly second: Readonly<Record<string, readonly Bonus[]>> }

export const STAGE = 10;
/** The pictures of the triangles: a row for each kind, those that point up before those that point down; the dark one first, then the lit one as a movie. */
export const [SHAPE_KINDS, DARK_AND_LIT, LINE_WAYS] = [9, 21, 3];
export const SHAPE_CELL: readonly [wide: number, tall: number] = [65, 57];
export const LINE_CELL: readonly [wide: number, tall: number] = [96, 86];
export type Look = "done" | "open" | "shut";
/** The window shows ten figures. When all are done, the same ten are lit a second time. */
export const stageOf = (figure: number): 1 | 2 => (figure < STAGE ? 1 : 2);
export function lookOf(at: number, figure: number): Look {
  const here = figure - (stageOf(figure) - 1) * STAGE;
  return at < here ? "done" : at === here ? "open" : "shut";
}
export const STONES = [{ stock: "heiyaoshiPoint", name: "Hắc Diệu Thạch" }, { stock: "heiyaoshiPoint2", name: "T.Hoa H.Diệu Thạch" }] as const;
export const stoneOf = (figure: number): (typeof STONES)[number] => STONES[figure < STAGE ? 0 : 1];
/** The stats in the order of the original. */
export const STATS: readonly (readonly [prop: number, name: string])[] = [
  [1, "HP"], [4, "Công VL"], [5, "Công MP"], [6, "Phòng VL"], [7, "Phòng MP"], [11, "Tốc"], [13, "Bạo"], [14, "XPN"], [31, "Kháng Bạo"], [34, "Miễn Tử"], [61, "Kháng XPN"], [59, "Giảm STVL Cuối"], [60, "Giảm STMP Cuối"], [62, "Tăng STVL Cuối"], [63, "Tăng STMP Cuối"],
];
const SHARES: ReadonlySet<number> = new Set([59, 60, 62, 63]);
const format = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 4 });
export const amountOf = (prop: number, amount: number): string => (SHARES.has(prop) ? `${format.format(amount * 100)}%` : format.format(amount));
export const wordsFor = (gives: readonly Bonus[]): string => gives.map(([prop, amount]) => `${STATS.find(([one]) => one === prop)?.[1] ?? `Thuộc tính ${prop}`} +${amountOf(prop, amount)}`).join("\n");

/** What the triangles of the second stage give, by figure and number of the triangle. Only the server knows it. */
function secondOf(answer: Value): Obsidian["second"] {
  const all = Object.entries(dict(dict(answer).TRIANGLE_FIGURE)).filter(([figure]) => Number(figure) > STAGE);
  return Object.fromEntries(all.flatMap(([figure, areas]) => Object.entries(dict(areas)).map(([id, area]) => [`${Number(figure) - STAGE - 1}/${Number(id) - 1}`, Object.entries(dict(dict(area).attribute)).map(([prop, amount]) => [Number(prop), Number(amount)] as const)] as const)));
}
export function obsidianOf(answer: Value): Obsidian {
  const { lastActFigure, actPoint, Buff } = dict(dict(answer).data);
  return { figure: Math.max(1, Number(lastActFigure) || 1) - 1, lit: new Set([1, ...listOf(actPoint).map(Number)]), gains: Object.fromEntries(Object.entries(dict(Buff)).map(([prop, amount]) => [prop, Number(amount)])), second: secondOf(answer) };
}
/** The figures before the open one are whole, those behind it are dark. */
export function litIn(at: number, { figure, lit }: Obsidian, { corners }: Pick<FigureData, "corners">): ReadonlySet<number> {
  const look = lookOf(at, figure);
  return look === "shut" ? new Set() : look === "open" ? lit : new Set(corners.map((_, index) => index + 1));
}
export const isLit = (corners: readonly number[], lit: ReadonlySet<number>): boolean => corners.every((one) => lit.has(one));

export const readObsidian = async (session: Session): Promise<Obsidian> => obsidianOf(await session.ask("initHeiyaoshiPanelData"));
/** With stones, or with gold for all of the price. The server tells the player why it refuses. */
export async function lightCorner(session: Session, corner: number, withGold: boolean): Promise<void> {
  const answer = dict(await session.ask("activateHeiyaoshiPoint", withGold ? 2 : 1, corner));
  if (answer.success !== true) throw new Error("Chưa kích hoạt được góc này.");
}
