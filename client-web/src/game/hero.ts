/** The numbers of the own character and the points still to give out. */
import type { Dict } from "./battle.ts";

export const CLASSES: readonly string[] = ["", "Chiến Binh", "Nhạc Công", "Danh Y", "Xạ Thủ", "Thợ Săn", "Hiệp Sĩ"];
/** Stands before the name of a class. */
export const CLASS_RANKS: Readonly<Record<number, string>> = { 0: "Kiến Tập", 1: "Sơ Cấp", 2: "Trung Cấp", 3: "Cao Cấp", 4: "Chuyên Gia", 5: "Tông Sư", 10: "Chuyển Sinh" };
export const POINTS = ["Strength", "Agility", "Stamina", "Intelligence", "Energy"] as const;
export type Point = (typeof POINTS)[number];
export type Draft = Readonly<Record<Point, number>>;
export const NO_DRAFT: Draft = { Strength: 0, Agility: 0, Stamina: 0, Intelligence: 0, Energy: 0 };

export const numberOf = (about: Dict, key: string): number => Math.trunc(Number(about[key] ?? 0)) || 0;
export const spent = (draft: Draft): number => POINTS.reduce((sum, name) => sum + draft[name], 0);
/** Adds or takes back a point, but never more than there are and never below what the character has. */
export function plan(draft: Draft, name: Point, step: number, points: number): Draft {
  const next = { ...draft, [name]: draft[name] + step };
  return next[name] < 0 || spent(next) > points ? draft : next;
}
/** The experience one level costs. Undefined at the last level. */
export function costOf(levels: readonly number[], level: number): number | undefined {
  const [before, after] = [levels[level - 1], levels[level]];
  return before === undefined || after === undefined ? undefined : after - before;
}
