/** What gear carries beyond its bonuses and gems: sublimation, Kỳ Linh, the numbers of small magic weapons, the round of the large ones and the stones of pet gear. The server sends them as texts in three flags. */
import { dict, type Dict } from "./battle.ts";
import type { Bonus } from "./items.ts";
import type { Line, NameTables } from "./tips.ts";

/** One step of sublimation: the share against its element, then two numbers for weapons and two for armour. */
export type SublimeRow = readonly [share: number, attack: readonly [Bonus, Bonus], defence: readonly [Bonus, Bonus]];
export interface ExtraTables { readonly gear: Readonly<Record<string, SublimeRow>>; readonly pet: Readonly<Record<string, SublimeRow>>; /** The skill every large magic weapon can learn. */ readonly skills: Readonly<Record<string, number>> }
export interface SpiritLine { readonly prop: number; readonly value: number; readonly most: number }
export interface Extras { readonly sublime?: { readonly level: number; readonly element: number }; readonly spirits?: readonly SpiritLine[]; readonly grown?: readonly Bonus[]; readonly stoneSkill?: number }

const parsed = (words: unknown): Dict => {
  if (typeof words !== "string" || !words.startsWith("{")) return {};
  try { return dict(JSON.parse(words)); } catch { return {}; }
};
const numberIn = (about: Dict, key: string): number => Number(about[key] ?? 0) || 0;
const SPIRITS = [0, 1, 2];
const FIRST_STONE = "1";
export function extrasOf(about: Dict): Extras {
  const [flag, spirits, stones] = [parsed(about.flag), parsed(about.flag2), parsed(about.flag3)];
  const level = numberIn(flag, "sublimeId");
  const grown = Object.keys(flag).filter((key) => key.startsWith("succ")).sort().map((key) => dict(flag[key])).map((one) => [numberIn(one, "propType"), numberIn(one, "propVal")] as const).filter(([prop]) => prop > 0);
  const lines = SPIRITS.map((index) => dict(spirits[index])).map((one) => ({ prop: numberIn(one, "t"), value: numberIn(one, "v"), most: numberIn(one, "max") })).filter(({ prop, most }) => prop > 0 && most > 0);
  const first = stones[FIRST_STONE];
  const stoneSkill = Array.isArray(first) ? Number(first[2]) || 0 : 0;
  return { ...(level > 0 ? { sublime: { level, element: numberIn(flag, "sublimeElement") } } : {}), ...(lines.length > 0 ? { spirits: lines } : {}), ...(grown.length > 0 ? { grown } : {}), ...(stoneSkill > 0 ? { stoneSkill } : {}) };
}

const ATTACK_PLACES = new Set([3, 6, 7, 8, 9, 11, 50, 51, 52, 56]);
const number = new Intl.NumberFormat("vi-VN");
export function sublimeLines({ level, element }: NonNullable<Extras["sublime"]>, row: SublimeRow | undefined, place: number, names: NameTables): readonly Line[] {
  if (!row) return [];
  const attacks = ATTACK_PLACES.has(place);
  const [share, attack, defence] = row;
  return [{ words: `Thuộc tính thăng hoa (+${level}):`, tone: "head" }, ...(attacks ? attack : defence).map(([prop, amount]): Line => ({ words: `${names.props[prop] ?? ""}: `, value: number.format(amount) })),
    ...(element > 0 ? [{ words: `${attacks ? "Tăng" : "Giảm"} sát thương đối với nguyên tố ${names.elements[element] ?? ""}: `, value: `${(share * 100).toFixed(2)}%` }] : [])];
}

/** The words of the original for Kỳ Linh. Its numbers are not those of the other bonuses. */
const SPIRIT_NAMES: Readonly<Record<number, string>> = {
  1: "G.Hạn HP", 2: "G.Hạn MP", 4: "Công VL", 5: "Công MP", 6: "Phòng VL", 7: "Phòng MP", 8: "Chính Xác", 9: "Né", 10: "Phản Kích", 11: "Tốc", 12: "Liên Kích", 13: "Bạo Kích", 14: "XPN", 31: "Kháng Bạo", 32: "Debuff Chính Xác", 34: "Miễn Tử",
  58: "Kháng Debuff", 59: "Giảm STVL Cuối", 60: "Giảm STMP Cuối", 61: "Kháng Xuyên", 62: "Tăng STVL Cuối", 63: "Tăng STMP Cuối", 71: "Tỉ Lệ Bạo Kích", 72: "Phá Kích",
};
const DECIMAL = new Set([8, 9, 10, 13, 14, 31, 32, 34, 58, 61, 71, 72]);
const SHARE = new Set([59, 60, 62, 63]);
export const spiritName = (prop: number): string => SPIRIT_NAMES[prop] ?? `Thuộc tính ${prop}`;
/** Each line lies between a tenth of its most and all of it. */
export const spiritRange = ({ prop, most }: SpiritLine): string => [most / 10, most].map((one) => (SHARE.has(prop) ? `${Number((one * 100).toFixed(3))}%` : String(Number(one.toFixed(3))))).join("-");
/** From this share of the most on, a line is orange, purple, blue, green or white. */
const COLORS = [[1, "orange"], [0.41, "purple"], [0.24, "blue"], [0.11, "green"], [0, "common"]] as const;
export type SpiritColor = (typeof COLORS)[number][1];
export function spiritWords({ prop, value, most }: SpiritLine): Line & { readonly color: SpiritColor } {
  const amount = DECIMAL.has(prop) ? value.toFixed(3) : SHARE.has(prop) ? `${(value * 100).toFixed(3)}%` : number.format(Math.ceil(value));
  return { words: `${spiritName(prop)}: `, value: amount, color: COLORS.find(([from]) => value / most >= from)?.[1] ?? "common", ...(value === most ? { after: " (Đầy)" } : {}) };
}

/** What the stars of a small magic weapon add to its numbers, in percent. */
const GROWN: readonly number[] = [0, 4, 12, 24];
export function grownLines(grown: readonly Bonus[], stars: number, names: NameTables): readonly Line[] {
  const more = GROWN[stars] ?? 0;
  return grown.map(([prop, amount]) => {
    const value = amount * (1 + more / 100);
    return { words: `${names.props[prop] ?? ""}: `, value: Number.isInteger(amount) ? number.format(Math.floor(Number(value.toFixed(6)))) : value.toFixed(1), ...(more > 0 ? { after: ` (${more}%)` } : {}) };
  });
}
const [ROUND_SEVEN, ROUND_EIGHT] = [7, 8];
/** The round of a large magic weapon. Between the last two rounds stands the charge it has reached. */
export const roundWords = (rank: number, charge: number): string => (rank <= 0 ? "" : `[Vòng ${Math.min(rank, ROUND_EIGHT)}]${rank === ROUND_SEVEN && charge > 0 ? `+${charge}` : ""}`);
export const skillWords = (name: string, level: number): string => `${name} ${"I".repeat(level)}`.trim();
