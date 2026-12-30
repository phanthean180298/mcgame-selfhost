/** Awakening: seven senses of eleven steps each strengthen the player, and the points of every sense open talents that change skills. The server decides; this knows the table. */
import { dict, type Dict } from "./battle.ts";
import { numberOf } from "./hero.ts";
import type { Bonus } from "./items.ts";
import { chanceIn } from "./liveRates.ts";
import type { Session } from "./session.ts";

export interface Step { readonly name: string; readonly level: number; readonly items: number; readonly money: number; readonly points: number; readonly rate: number; readonly gives: readonly Bonus[] }
export interface Talent { readonly id: number; readonly hero: number; readonly place: number; readonly name: string; readonly words: readonly string[]; readonly icon: string; readonly cost: number; readonly most: number; readonly need: number; readonly codes: readonly string[] }
export interface AwakenData { readonly steps: readonly Step[]; readonly talents: readonly Talent[]; readonly rules: string; readonly ground: string; /** The medal of every sense, lit and grey. */ readonly medals: readonly (readonly [lit: string, grey: string])[] }
export const SENSES = ["Thính Giác", "Vị Giác", "Khứu Giác", "Thị Giác", "Xúc Giác", "Tiên Tri", "Ngoại Cảm"] as const;
export const NODE = 11;
export const chanceOf = (level: number, { rate }: Step): number => chanceIn("rate_awaken", level, rate);
export const TOP = NODE * SENSES.length;
export const STONE = 4913;
export const PLACES = 6;
const NAMES: Readonly<Record<number, string>> = {
  1: "HP", 4: "Công VL", 5: "Công MP", 6: "Phòng VL", 7: "Phòng MP", 8: "C.Xác", 9: "N.Tránh", 11: "Tốc", 13: "B.Kích", 14: "XPN", 31: "Kh.Bạo", 34: "Miễn Tử",
  59: "Giảm STVL Cuối", 60: "Giảm STMP Cuối", 61: "Kháng XPN", 62: "Tăng STVL Cuối", 63: "Tăng STMP Cuối",
};
/** These are kept as parts of one and shown as percentages. */
const PARTS: ReadonlySet<number> = new Set([62, 63]);
const two = (value: number): string => (Number.isInteger(value) ? String(value) : value.toFixed(2));
export const gainWords = ([prop, amount]: Bonus): string => `${NAMES[prop] ?? prop}+${PARTS.has(prop) ? `${(amount * 100).toFixed(2)}%` : two(Math.round(amount * 100) / 100)}`;

export const levelOf = (self: Dict): number => Math.min(TOP, numberOf(self, "awakenLevel"));
/** What all steps so far give together: plain numbers first, then the percentages, each in the order of their kind. */
export function sumOf(level: number, { steps }: AwakenData): { readonly plain: readonly Bonus[]; readonly parts: readonly Bonus[] } {
  const all = steps.slice(0, level).flatMap(({ gives }) => gives).reduce((sums, [prop, amount]) => new Map([...sums, [prop, (sums.get(prop) ?? 0) + amount]]), new Map<number, number>());
  const sorted = [...all].sort(([one], [other]) => one - other);
  return { plain: sorted.filter(([prop]) => !PARTS.has(prop)), parts: sorted.filter(([prop]) => PARTS.has(prop)) };
}
/** Which figure stands on the sky, 1 to 7, and which of its pictures: one more star shines in each, 1 to 11. */
export function figureOf(level: number): readonly [sense: number, picture: number] {
  if (level >= TOP) return [SENSES.length, NODE];
  return [Math.floor(level / NODE) + 1, (level % NODE) + 1];
}
/** The points that all steps of a sense give together. */
export const pointsOf = (sense: number, { steps }: AwakenData): number => steps.slice((sense - 1) * NODE, sense * NODE).reduce((sum, { points }) => sum + points, 0);
export const talentsOf = (hero: number, { talents }: AwakenData): readonly (Talent | undefined)[] => Array.from({ length: PLACES }, (_, index) => talents.find((one) => one.hero === hero && one.place === index + 1));
export const talentLevel = (self: Dict, { codes }: Talent): number => numberOf(dict(self.awakenPointDict), codes[0]!);
/** Why a talent cannot be raised or lowered now, in the words of the original. */
export function whyNotRaise(self: Dict, talent: Talent): string {
  if (numberOf(self, "awakenPoint") < talent.cost) return "Điểm giác ngộ không đủ, không thể học";
  if (talentLevel(self, talent) >= talent.most) return "Thiên phú này đã đạt cấp cao nhất";
  return numberOf(self, "awakenPointUsed") < talent.need ? `Để học cần có ${talent.need} điểm giác ngộ` : "";
}
export const whyNotLower = (self: Dict, talent: Talent): string => (talentLevel(self, talent) <= 0 ? "Chưa học được thiên phú này" : "");

/** Tries the next step. The answer is the gold that is missing for the stones, or nothing. A lost try is an ordinary answer. */
async function attemptStep(session: Session, call: string, ...more: readonly boolean[]): Promise<number | undefined> {
  const answer = dict(await session.askPlain(call, ...more));
  if (answer.needGold !== undefined) return numberOf(answer, "needGold");
  if (answer.success === undefined) return undefined;
  session.learnSouls({ awakenAdd: numberOf(answer, "awakenAdd"), ...(answer.success === true ? { awakenLevel: numberOf(answer, "awakenLevel"), awakenPoint: numberOf(answer, "awakenPoint") } : {}) });
  return undefined;
}
/** What several tries in a row said together: the level stands there if any of them was won. */
export function learnStep(session: Session, news: Dict): void {
  const known = ["awakenAdd", "awakenLevel", "awakenPoint"].filter((key) => news[key] !== undefined).map((key) => [key, numberOf(news, key)] as const);
  if (known.length > 0) session.learnSouls(Object.fromEntries(known));
}
export const awake = (session: Session, buys: boolean): Promise<number | undefined> => attemptStep(session, "awakening", buys);
export const awakeBought = (session: Session): Promise<number | undefined> => attemptStep(session, "ensureBuyAwaken");
async function change(session: Session, call: string, { id }: Talent): Promise<void> {
  const answer = await session.ask(call, id);
  if (answer.awakenDict === undefined) return;
  session.learnSouls({ awakenPoint: numberOf(answer, "awakenPoint"), awakenPointUsed: numberOf(answer, "awakenPointUsed"), awakenPointDict: dict(answer.awakenDict) });
}
export const raise = (session: Session, talent: Talent): Promise<void> => change(session, "addAwakenPoint", talent);
export const lower = (session: Session, talent: Talent): Promise<void> => change(session, "reduceAwakenPoint", talent);
