/** Magic weapons in the workshop: the prices and conditions, which are those of the server, and its calls. */
import { md5 } from "../net/md5.ts";
import type { Value } from "../net/channel.ts";
import { dict, type Dict } from "./battle.ts";
import { Places, type Bonus, type Owned, type Things } from "./items.ts";
import { inBag, REFUSED, type Craft, type Workshop } from "./workshop.ts";

/** The colour is that of the template; life and speed are the full numbers, of which a rank is a share. */
export type MagicRow = readonly [main: 0 | 1, color: number, life: number, speed: number];
/** One of the fifty charges to rank 8: the numbers it gives, and what it costs. */
export type Charge = readonly [life: number, speed: number, crystals: number, spirit: number, rate: number];
export const Stone = { repair: 2330, skill: 2331, move: 2356, reset: 3228, rank: 4758, refine: 3740 } as const;
export const BAGS: ReadonlySet<number> = new Set([3849, 3850, 3851, 3852, 3853, 3854, 3855, 3856, 3857, 3858, 4905, 4906, 4907]);
export const RESET = { stones: 5, spirit: 40_000, level: 5 } as const;
export const OPEN_COST = 20;
export const STONE_PRICE = 5;
export const LINES = 3;
export const BATCH = 10;
const REFINED_COLOR = 2;
const SPIRIT: readonly number[] = [0, 400_000, 792_000, 1_440_000, 2_470_000, 4_032_000, 6_300_000, 9_472_000, 13_770_000, 19_440_000, 26_752_000, 36_000_000, 47_502_000, 61_600_000, 78_660_000, 99_072_000, 111_360_000, 124_416_000, 138_240_000, 152_832_000, 168_192_000];
const TOP_LEVEL = SPIRIT.length - 1;
const [LIFE, SPEED] = [1, 11];
const [TOP_RANK, FULL_RANK] = [7, 8];

/** What one more level costs, 0 when there is none. */
export const spiritFor = (level: number): number => SPIRIT[level + 1] ?? 0;
export const moveCost = (level: number): number => Math.floor((SPIRIT[level] ?? 0) / 10);
/** Dismantling gives back 40% of the points spent on levels. */
export const refund = (level: number): number => Math.floor((SPIRIT.slice(1, level + 1).reduce((sum, one) => sum + one, 0) * 40) / 100);
const limit = (full: number, rank: number): number => Math.floor((full * (rank + 2)) / 10);
const amountOf = (thing: Owned, wanted: number): number => thing.bonuses.find(([prop]) => prop === wanted)?.[1] ?? 0;
export const numbersOf = (thing: Owned): readonly [life: number, speed: number] => [amountOf(thing, LIFE), amountOf(thing, SPEED)];
export function rankOf(amount: number, full: number): number {
  if (full <= 0 || amount <= 0) return 0;
  if (amount >= full * 2) return FULL_RANK;
  for (let rank = 1; rank < TOP_RANK; rank += 1) if (amount <= limit(full, rank)) return rank;
  return TOP_RANK;
}
export const topOf = ([, , life, speed]: MagicRow): readonly Bonus[] => [[LIFE, limit(life, TOP_RANK)], [SPEED, limit(speed, TOP_RANK)]];

export type Kind = "main" | "sub" | "any";
const isKind = (row: MagicRow | undefined, kind: Kind): boolean => row !== undefined && (kind === "any" || (row[0] === 1) === (kind === "main"));
export const magicOf = (things: Things, craft: Craft, kind: Kind): readonly Owned[] =>
  [...things.values()].filter((one) => one.equipment && isKind(craft.magic[one.template], kind) && (inBag(one) || (one.place >= Places.worn[0] && one.place <= Places.worn[1]))).sort((one, two) => one.place - two.place);

export function levelProblem(thing: Owned): string | undefined {
  if (!thing.bound) return "Thần khí phải khóa.";
  return thing.stars >= TOP_LEVEL ? "Thần khí đã đạt cấp tối đa." : undefined;
}
export function resetProblem(thing: Owned): string | undefined {
  if (!thing.bound) return "Phải là thần khí khóa";
  return thing.stars < RESET.level ? "Cấp độ thần khí thấp nhất là 5" : undefined;
}
export const refineProblem = (thing: Owned, craft: Craft): string | undefined =>
  thing.bound && craft.magic[thing.template]?.[1] === REFINED_COLOR ? undefined : "Chỉ có thần khí phụ khóa phẩm chất xanh lam mới có thể tẩy luyện";
export function moveProblem(from: Owned, to: Owned): string | undefined {
  if (from.id === to.id || from.template !== to.template) return "Chỉ chuyển được giữa hai thần khí chính cùng loại";
  return numbersOf(to)[0] >= numbersOf(from)[0] ? "Thần khí mục tiêu phải có điểm thuộc tính thấp hơn" : undefined;
}
/** The next charge, or why there is none. */
export function chargeOf(thing: Owned, craft: Craft): Charge | string {
  const row = craft.magic[thing.template]!;
  const [life, speed] = numbersOf(thing);
  if (!thing.bound || thing.stars < TOP_LEVEL || life < limit(row[2], TOP_RANK) || speed < limit(row[3], TOP_RANK)) return "Thần khí chính không đủ điều kiện tăng vòng";
  return craft.charges[thing.template]?.find(([after]) => after > life) ?? "Thần khí chính đã ở vòng 8";
}

/** The refined lines of a second weapon. A line that is not opened is missing. */
export type Lines = readonly (Bonus | undefined)[];
const linesOf = (value: Value | undefined): Lines => Array.from({ length: LINES }, (_, index) => {
  const { propType, propVal } = dict(dict(value)[`succ${index}`]);
  return Number(propType) > 0 ? ([Number(propType), Number(propVal)] as const) : undefined;
});
/** Where the four colours of a line end; the last is the highest number there is. */
const TOPS: Readonly<Record<number, readonly [number, number, number, number]>> = {
  1: [2680, 4926, 11999, 12000], 2: [112, 205, 499, 500], 4: [670, 1232, 2999, 3000], 5: [536, 985, 2399, 2400], 6: [2233, 4105, 9999, 10000], 7: [2233, 4105, 9999, 10000],
  8: [1.1, 2.1, 4.9, 5], 9: [1.1, 2.1, 4.9, 5], 11: [268, 493, 1199, 1200], 13: [0.9, 1.6, 3.9, 4], 27: [0.9, 1.6, 3.9, 4],
};
export const lineColor = ([prop, amount]: Bonus): number => Math.max(0, TOPS[prop]?.findIndex((top) => amount <= top) ?? 0);
/** The colour of a line that cannot grow any more. */
export const FULL = 3;
/** A line starts at a tenth of its highest number. */
export const lineLeast = (line: Bonus): number => lineTop(line) / 10;
export const lineTop = ([prop]: Bonus): number => TOPS[prop]?.[3] ?? 0;
/** One stone for every open line and one more for every locked one. Nothing to roll costs nothing. */
export function refineStones(lines: Lines, locks: readonly boolean[]): number {
  const open = lines.filter(Boolean).length;
  const locked = lines.filter((line, index) => line && locks[index]).length;
  return open === locked ? 0 : open + locked;
}

/** The locks after one was pressed, or nothing when no line would be left to roll. */
export function lockAt(lines: Lines, locks: readonly boolean[], index: number): readonly boolean[] | undefined {
  const next = locks.map((one, at) => (at === index ? !one : one));
  return lines.some((line, at) => line && !next[at]) ? next : undefined;
}

/** Some results come as a call of the server beside the answer. */
export interface Hearer { askFor(news: string, call: string, ...args: readonly Value[]): Promise<Dict> }

export class MagicWorkshop {
  constructor(private readonly work: Workshop, private readonly session: Hearer) {}
  private async must(call: string, ...args: readonly Value[]): Promise<Dict> {
    const answer = await this.work.ask(call, ...args);
    if (!answer.succ) throw new Error(String(answer.msg ?? REFUSED));
    return answer;
  }
  async raise(weapon: number): Promise<number> { return Number((await this.must("mWeaponUpgrade", weapon)).level); }
  /** Weapons and the bags that hold one. The answer tells which stones came. */
  async dismantle(thing: number, isBag: boolean, second: string): Promise<readonly [template: number, count: number]> {
    const answer = await this.must("magicWeaponResolve", thing, md5(second), isBag ? 1 : 0);
    return [Number(answer.giid), Number(answer.stackNum)];
  }
  async repair(weapon: number, stone: number): Promise<void> {
    const answer = await this.work.ask("magicWeaponRepair", weapon, stone);
    if (!answer.succ) throw new Error("Thần khí này chưa cần sửa.");
  }
  /** The first place holds the skill the weapon was made with. It never changes. */
  async skills(weapon: number): Promise<readonly (readonly [place: number, skill: number])[]> {
    return Object.entries(await this.work.ask("getMWSkills", weapon)).map(([place, skill]) => [Number(place), Number(skill)] as const).filter(([place, skill]) => place > 1 && skill > 0);
  }
  async rollSkill(weapon: number, stone: number, place: number): Promise<number> { return Number((await this.must("magicWeaponResetSkill", weapon, stone, place)).sid); }
  async move(from: number, to: number, stone: number, second: string): Promise<void> { await this.must("MWTrans", from, to, stone, md5(second)); }
  /** Rolls new numbers. They count only after `keepNumbers`. */
  async rollNumbers(weapon: number, stone: number): Promise<readonly Bonus[]> {
    await this.work.pause("magicWeaponResetProp");
    const news = await this.session.askFor("onMagicWeaponResetProp", "magicWeaponResetProp", weapon, stone);
    return [[LIFE, Number(news.newMainPropNum1)], [SPEED, Number(news.newMainPropNum2)]];
  }
  async keepNumbers(): Promise<void> { await this.work.ask("applyMWResetProp"); }
  async charge(weapon: number, crystals: number): Promise<string> {
    const answer = await this.work.ask("magicWeaponStage", weapon, crystals);
    if (!answer.update) throw new Error(String(answer.msg ?? REFUSED));
    return String(answer.msg);
  }
  async lines(weapon: number): Promise<Lines> { return linesOf((await this.work.ask("showMWInfo", weapon)).flag); }
  async open(weapon: number, line: number): Promise<void> {
    const answer = await this.work.ask("activateMWPro", weapon, line);
    if (!answer.flag) throw new Error(answer.f ? "Hãy kích hoạt lần lượt từ dòng đầu. Nhân vật cần cấp 50." : REFUSED);
  }
  async refine(weapon: number, locks: readonly boolean[], buys: boolean): Promise<Lines> {
    const { newPro } = await this.work.ask("succinctMW", weapon, [...locks], buys);
    if (!newPro) throw new Error(REFUSED);
    return linesOf(newPro);
  }
  /** Ten results at once, only for VIP. */
  async refineMany(weapon: number, locks: readonly boolean[], buys: boolean): Promise<readonly Lines[]> {
    await this.work.pause("succinctMWByVip");
    const all = dict((await this.session.askFor("showVipSuccinctPanel", "succinctMWByVip", weapon, [...locks], buys)).resultArr);
    const results = Array.from({ length: BATCH }, (_, index) => all[`vip${index}`]).filter((one) => one !== undefined);
    if (results.length === 0) throw new Error(REFUSED);
    return results.map(linesOf);
  }
  async keepLines(option: number): Promise<void> {
    if (!(await this.work.ask("onSureSuccinctMW", 1, option)).f) throw new Error(REFUSED);
  }
}
