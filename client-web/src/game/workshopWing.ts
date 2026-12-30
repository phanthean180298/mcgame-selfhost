/** Wings and feathers in the workshop: the prices and conditions, which are those of the server, and its calls. */
import type { Value } from "../net/channel.ts";
import { dict, type Dict } from "./battle.ts";
import { ownedOf, type Bonus, type Owned, type Things } from "./items.ts";
import { chanceIn } from "./liveRates.ts";
import { HOLES, isAtHand, REFUSED, vipRate, type Craft, type Workshop } from "./workshop.ts";

/** The numbers of the template, before the colour and the stars: speed, life, both defences, and the locked share. */
export type WingRow = readonly [speed: number, life: number, defense: number, magic: number, fixed: number];
/** The properties count in numbers of their own, which only tell which feathers bite each other. */
export type FeatherRow = readonly [kind: number, color: number, next: number, props: readonly number[]];
export type FormulaRow = readonly [makes: number, one: number, two: number];
export const WingStuff = { star: 2906, hole: 2907, roll: 2937, bind: 2843, luck: 3021, mixLuck: 3017 } as const;
export const WingCost = { hole: 50_000, roll: 50_000, bind: 30_000 } as const;
export const BIND_PIECES = 10;
export const FEATHERS_UP = 5;
export const JOIN = 4;
const [BLUE, PURPLE, BEST] = [2, 3, 4];
const LIGHT_WING = 1675;
const OTHER_KIND = 5;
const [LUCK_UP, LUCK_MIX] = [5, 10];
const DOUBLE_KIND = 1404;
const JOIN_RATES = [100, 80, 50, 30];
const SENIOR_RATES: Readonly<Record<number, readonly number[]>> = { 2: [50, 53, 58, 65, 74, 85, 100], 3: [30, 33, 36, 40, 44, 49, 54, 60, 66, 73, 81, 90, 100] };
const MOST_HOLES = [4, 4, 4, 6, 10];
const HOLE_PIECES = [1, 5, 25, 125, 625];
const ROLL_PIECES: Readonly<Record<number, number>> = { 3: 5, 4: 15 };
const UP_RATES = [100, 90, 75, 55];
const MIX_RATES: Readonly<Record<number, number>> = { 2: 60, 3: 30 };
const REMOVE_COSTS = [25_000, 125_000, 700_000, 4_500_000, 40_000_000];
const STAR_GROWTH = [1, 1.1, 1.21, 1.33, 1.46, 1.61, 1.77, 1.94, 2.14, 2.36, 2.6];
/** The best quality of every colour, white to orange. */
const TOPS = [1, 1.25, 1.5, 2.1, 3.5];
const [LIFE, SPEED, DEFENSE, MAGIC] = [1, 11, 6, 7];

export const wingsOf = (things: Things, craft: Craft): readonly Owned[] =>
  [...things.values()].filter((one) => one.equipment && craft.wings[one.template] !== undefined && isAtHand(one)).sort((one, two) => one.place - two.place);
const grown = (amount: number, stars: number): number => Math.floor(amount * (STAR_GROWTH[stars] ?? 1));
/** The numbers as they count now: speed and life grow with the stars. */
export const wingNumbers = ({ bonuses, stars }: Owned): readonly Bonus[] => bonuses.map(([prop, amount]) => [prop, prop === LIFE || prop === SPEED ? grown(amount, stars) : amount] as const);
export function bestNumbers({ template, color, stars }: Owned, craft: Craft): { readonly all: readonly Bonus[]; readonly fixed: readonly Bonus[] } {
  const [speed, life, defense, magic, fixed] = craft.wings[template]!;
  const top = (amount: number, share = TOPS[color] ?? 1): number => Math.round(amount * share);
  return { all: [[SPEED, grown(top(speed), stars)], [LIFE, grown(top(life), stars)], [DEFENSE, top(defense)], [MAGIC, top(magic)]], fixed: [[SPEED, top(fixed)], [LIFE, top(fixed)]] };
}
export const bestFixed = ({ template }: Owned, craft: Craft): readonly Bonus[] => [SPEED, LIFE].map((prop) => [prop, Math.round(craft.wings[template]![4] * TOPS[BEST]!)] as const);

/** The chance of a joining, or why it cannot be. */
export function joinRate(main: Owned, others: readonly Owned[], senior: boolean, vip = 0): number | string {
  if (main.color >= BEST) return "Cánh đã đạt giới hạn dung hợp, không thể dung hợp nữa";
  if (others.some(({ color }) => color !== main.color)) return "Màu sắc cánh không phù hợp!";
  const strangers = others.filter(({ template }) => template !== main.template).length;
  if (senior) {
    const rates = SENIOR_RATES[main.color];
    if (!rates) return "Dung hợp cao cấp chỉ dành cho cánh lam và tím.";
    if (strangers > 0) return "Vui lòng đặt cánh cùng loại";
    return chanceIn(main.color === PURPLE ? "rate_wing_senior_purple" : "rate_wing_senior_blue", others.length - JOIN, rates[others.length - JOIN]) ?? `Cần từ ${JOIN} đến ${mostJoined(main.color)} cánh phụ.`;
  }
  if (others.length !== JOIN) return `Cần ${JOIN} cánh phụ cùng màu.`;
  if (strangers > 0 && [main, ...others].some(({ template }) => template === LIGHT_WING)) return "Cánh Ánh Sáng chỉ dung hợp với cánh cùng loại.";
  return chanceIn("rate_wing", main.color, JOIN_RATES[main.color]!) - strangers * OTHER_KIND + (main.color === PURPLE ? vipRate(vip) : 0);
}
export const mostJoined = (color: number): number => JOIN - 1 + (SENIOR_RATES[color]?.length ?? 1);
export const mostHoles = ({ color }: Owned): number => MOST_HOLES[color] ?? 0;
export const holePieces = (drilled: number): number => HOLE_PIECES[Math.floor(drilled / 2)] ?? 0;
export const rollPieces = ({ color }: Owned): number => ROLL_PIECES[color] ?? 0;
export function rollProblem(wing: Owned): string | undefined {
  if (wing.color < PURPLE) return "Chỉ có cánh tím và cam mới có thể tái thiết lập thuộc tính";
  return wing.bound ? undefined : "Cánh cần phải khóa";
}
export function bindProblem(wing: Owned): string | undefined {
  if (wing.color < BLUE) return "Chỉ có cánh phẩm chất màu xanh lam trở lên mới có thể thay đổi thuộc tính khóa";
  return wing.bound ? undefined : "Cánh cần phải khóa";
}

/** How many lucky things bring a chance to the full hundred. More are refused. */
const luckFor = (rate: number, step: number): number => Math.ceil((100 - rate) / step);
export const canRaise = (thing: Owned, craft: Craft): boolean => (craft.feathers[thing.template]?.[2] ?? 0) > 0 && thing.count >= FEATHERS_UP;
export function raiseRate([, color]: FeatherRow, luck: number): { readonly rate: number; readonly most: number } {
  const rate = chanceIn("rate_feather", color, UP_RATES[color]) ?? 0;
  return { rate: Math.min(100, rate + luck * LUCK_UP), most: luckFor(rate, LUCK_UP) };
}
export function featherMixRate(craft: Craft, [makes]: FormulaRow, luck: number): { readonly rate: number; readonly most: number } {
  const props = craft.feathers[makes]?.[3].length ?? 0;
  const rate = chanceIn("rate_feather_mix", props - 2, MIX_RATES[props]) ?? 0;
  return { rate: Math.min(100, rate + luck * LUCK_MIX), most: luckFor(rate, LUCK_MIX) };
}
export const removeCost = ([, color]: FeatherRow): number => REMOVE_COSTS[color] ?? 0;
/** Odd holes are for the player and even ones for the pet. Each side takes every kind once, the last kind twice, and no property twice. */
export function fitsHole(feather: FeatherRow, hole: number, inside: readonly number[], wing: Owned, craft: Craft): boolean {
  if (feather[1] > wing.color) return false;
  const side = inside.flatMap((one, index) => (index + 1 !== hole && index % 2 === (hole - 1) % 2 && craft.feathers[one] ? [craft.feathers[one]] : []));
  if (side.some(([, , , props]) => props.some((prop) => feather[3].includes(prop)))) return false;
  return side.filter(([kind]) => kind === feather[0]).length < (feather[0] === DOUBLE_KIND ? 2 : 1);
}

export interface Rolled { readonly all: readonly Bonus[]; readonly fixed: readonly Bonus[] }
export class WingWorkshop {
  constructor(private readonly work: Workshop) {}
  private async must(call: string, ...args: readonly Value[]): Promise<Dict> {
    const answer = await this.work.ask(call, ...args);
    if (!answer.f) throw new Error(REFUSED);
    return answer;
  }
  /** The server says only yes or no, so a lost joining and a refused one are told apart by the wings that are gone. */
  async join(wing: number, others: readonly number[], senior: boolean): Promise<boolean> {
    const all = Object.fromEntries(others.map((id, index) => [`w${index + 1}`, id]));
    return Boolean((await this.work.ask(senior ? "wingSeniorJoin" : "wingJoin", wing, all)).f);
  }
  async dig(wing: number, thing: number): Promise<void> { await this.must("addWingHole", wing, thing); }
  async star(wing: number, thing: number, pieces: number, upTo = 0): Promise<{ readonly won: boolean; readonly stars: number }> {
    const answer = await this.work.ask("addWingStar", pieces, wing, thing, upTo);
    if (answer.upgradeNum === undefined) throw new Error(REFUSED);
    return { won: answer.flag === true, stars: Number(answer.upgradeNum) };
  }
  async roll(wing: Owned, thing: number): Promise<Rolled> {
    const news = ownedOf((await this.must("changeWingPrefix", { e: wing.id, i: thing })).n!);
    return { all: wingNumbers({ ...news, stars: wing.stars }), fixed: news.fixed ?? [] };
  }
  async bind(wing: number, thing: number): Promise<Rolled> {
    const { mainProp1, b11, mainProp2, b12 } = await this.must("changeWingBind", wing, thing);
    return { all: [], fixed: [[Number(mainProp1), Number(b11)], [Number(mainProp2), Number(b12)]] };
  }
  async keep(what: "roll" | "bind", yes: boolean): Promise<void> {
    const { f } = await this.work.ask(what === "roll" ? "sureChangeWingPrefix" : "sureChangeWingBind", yes ? 1 : -1);
    if (yes && f !== "sure") throw new Error(REFUSED);
  }
  /** The ten holes: -1 is not drilled, 0 is empty, anything else is the feather inside. */
  async holes(wing: number): Promise<readonly number[]> {
    const all = await this.work.ask("getFeatherData", wing);
    if (all.id === undefined) throw new Error(REFUSED);
    return Array.from({ length: HOLES }, (_, index) => Number(all[`t${index + 1}`] ?? -1));
  }
  /** The answer is a bare number, so the holes tell what went in. */
  async set(wing: number, feathers: ReadonlyMap<number, number>, before: readonly number[]): Promise<readonly number[]> {
    await this.work.ask("addWingFeather", wing, Object.fromEntries([...feathers].map(([hole, idx]) => [String(hole), { idx, flag: false }])));
    const after = await this.holes(wing);
    if (after.every((one, index) => one === before[index])) throw new Error(REFUSED);
    return after;
  }
  async take(wing: number, hole: number): Promise<readonly number[]> {
    await this.work.ask("featherDel", wing, hole);
    const after = await this.holes(wing);
    if (after[hole - 1] !== 0) throw new Error("Bỏ lông vũ thất bại. Cần đủ bạc và một ô trống trong túi.");
    return after;
  }
  /** Five feathers for one better, once or as often as they last. Tells how many came. */
  async raise(feather: number, luck: number, pieces: number, all: boolean): Promise<number> {
    const answer = await this.work.ask("featherUpdate", feather, pieces > 0 ? luck : -1, pieces > 0 ? pieces : -1, !all, false);
    if (answer.slotId === undefined) throw new Error(REFUSED);
    return answer.flag ? Number(answer.finalNum) : 0;
  }
  async mix(formula: number, feathers: readonly [number, number], luck: number, pieces: number): Promise<boolean> {
    const of = (idx: number): Dict => ({ idx, flag: false });
    const answer = dict(await this.work.ask("featherMix", of(formula), { 1: of(feathers[0]), 2: of(feathers[1]) }, pieces > 0 ? luck : -1, pieces > 0 ? pieces : -1));
    if (Number(answer.fid) === -1) throw new Error("Đặt nguyên liệu sai");
    if (Number(answer.fid) === -2) throw new Error("Không đủ Lông Vũ Chúc Phúc Cao Cấp.");
    if (answer.f === undefined) throw new Error(REFUSED);
    return Boolean(answer.f);
  }
}
