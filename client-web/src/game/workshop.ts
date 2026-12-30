/** The rules of the workshop and its calls. The server decides; the rules here only choose what is offered and which chance is shown. */
import type { Value } from "../net/channel.ts";
import { dict, type Dict } from "./battle.ts";
import { chanceIn } from "./liveRates.ts";
import type { Charge, MagicRow } from "./workshopMagic.ts";
import type { LifeBook } from "./lifeSkill.ts";
import type { PetRow } from "./workshopPet.ts";
import type { RefitRow, SublimeRow } from "./workshopRefit.ts";
import type { FeatherRow, FormulaRow, WingRow } from "./workshopWing.ts";
import { isWithin, Places, type Owned, type Things } from "./items.ts";

export type Need = readonly [template: number, count: number];
export type Recipe = readonly [id: number, name: string, type: number, level: number, classes: readonly number[], needs: readonly Need[]];
/** How many holes a piece can have, and whether its kind comes with a soul. */
export type GearRow = readonly [holes: number, soul: 0 | 1];
export type GemRow = readonly [next: number, gold: number];
export type GuideName = "star" | "gem" | "mix" | "grow" | "hole" | "soul" | "petStar" | "petLevel" | "petColor" | "petBind" | "petReset" | "magicLevel" | "magicApart" | "magicRepair" | "magicRefine" | "magicSkill" | "magicMove" | "magicReset" | "magicRank" | WingGuide | RefitGuide;
export type RefitGuide = "level" | "quality" | "name" | "element" | "bind" | "apart" | "sublime" | "sublimeElement" | "petSublime" | "petElement";
export type WingGuide = "wingJoin" | "wingRoll" | "wingBind" | "wingHole" | "wingStar" | "featherUp" | "featherSet" | "featherMix";
export interface Craft {
  readonly recipes: readonly Recipe[];
  readonly gems: Readonly<Record<string, GemRow>>;
  readonly gear: Readonly<Record<string, GearRow>>;
  readonly pet: Readonly<Record<string, PetRow>>;
  readonly magic: Readonly<Record<string, MagicRow>>;
  readonly charges: Readonly<Record<string, readonly Charge[]>>;
  readonly wings: Readonly<Record<string, WingRow>>;
  readonly feathers: Readonly<Record<string, FeatherRow>>;
  readonly formulas: Readonly<Record<string, FormulaRow>>;
  readonly refits: Readonly<Record<string, RefitRow>>;
  /** By level, from the first. */
  readonly sublime: { readonly gear: readonly SublimeRow[]; readonly pet: readonly SublimeRow[] };
  readonly life: LifeBook;
  readonly guides: Readonly<Record<GuideName, string>>;
}

export const GROUPS: readonly (readonly [name: string, types: readonly (readonly [type: number, name: string])[]])[] = [
  ["Vũ khí", [[100, "Chùy"], [101, "Trượng"], [102, "Súng"], [103, "Kiếm"], [104, "Cầm"], [105, "Bổng"]]],
  ["Trợ thủ", [[200, "Thuẫn"], [201, "Sách"], [202, "Hộ uyển"], [203, "Chủy thủ"], [204, "Cầm cung"], [205, "Găng tay"]]],
  ["Trang bị", [[300, "Mũ"], [301, "Áo"], [302, "Quần"], [303, "Đai"], [304, "Giày"], [305, "Hộ vai"]]],
  ["Trang sức", [[400, "Dây chuyền"], [401, "Nhẫn"], [402, "Trang sức 1"], [403, "Trang sức 2"]]],
];
export const DIAMOND = 16;
export const STAR_STONE = 5;
export const MOST_STARS = 10;
export const HOLES = 10;
export const HOLE_COST = 2000;
export const SOUL_COST = 50_000;
const MATERIALS = new Set([7, 18, 21, 22, 23, 24, 25, 26, 27, 28]);
/** The guild material grows like the others. */
const GUILD_MATERIAL = 2039;
const BEST_COLOR = 5;
/** Materials of level 6 are only for gear above this level. */
const [TOP_LEVEL, TOP_FROM] = [6, 60];
const SOUL_NAMES = ["", "Công vật lý", "Công ma pháp", "Bạo kích", "Xuyên Phòng Ngự", "Giảm sát thương vật lý", "Giảm sát thương ma pháp", "Giảm sát thương", "Tăng HP"];
const LUCKY = 3263;
const STAR_RATES = [100, 100, 100, 90, 80, 70, 60, 50, 30, 30, 30];
const LUCKY_RATES = [100, 100, 100, 100, 100, 95, 80, 70, 45, 45, 45];

export const inBag = ({ place }: Owned): boolean => isWithin(place, Places.bag);
const isWorn = ({ place }: Owned): boolean => isWithin(place, Places.worn);
/** Gear is worked on where it is: in the bag, on the player or on a pet. */
export const isAtHand = ({ place }: Owned): boolean => [Places.worn, Places.petWorn, Places.bag].some((range) => isWithin(place, range));
/** Materials and diamonds: the colour is the level, counted from 1. */
export const levelOf = ({ color }: Owned): number => color + 1;

/** Gear for the workshop: what is worn first, then the bag, in the order of the places. */
export const gearOf = (things: Things, craft: Craft): readonly Owned[] =>
  [...things.values()].filter((one) => one.equipment && craft.gear[one.template] !== undefined && (isWorn(one) || inBag(one))).sort((one, two) => one.place - two.place);
export const bagOf = (things: Things, fits: (thing: Owned) => boolean): readonly Owned[] =>
  [...things.values()].filter((one) => !one.equipment && inBag(one) && fits(one)).sort((one, two) => one.template - two.template || two.color - one.color || one.place - two.place);
/** The thing that lies ready by itself: the lowest level that will do, and of that the locked pile. */
export const readyOf = (things: Things, fits: (thing: Owned) => boolean): Owned | undefined =>
  [...bagOf(things, fits)].sort((one, two) => one.color - two.color || Number(two.bound) - Number(one.bound))[0];
export const isGem = (thing: Owned, craft: Craft): boolean => craft.gems[thing.template] !== undefined;
export const canMix = (thing: Owned): boolean => (MATERIALS.has(thing.template) || thing.template === GUILD_MATERIAL) && thing.color < BEST_COLOR;
export const canGrow = (thing: Owned, craft: Craft): boolean => (craft.gems[thing.template]?.[0] ?? 0) > 0;

export const starRate = (stars: number, stones: number, lucky: boolean): number =>
  stars >= MOST_STARS ? 0 : Math.min(100, Math.floor((chanceIn("rate_star", stars, (lucky ? LUCKY_RATES : STAR_RATES)[stars + 1]!, lucky ? 1 : 0) * stones) / 5));
export const isLucky = (auras: ReadonlyMap<number, { readonly state: number }>): boolean => [...auras.values()].some(({ state }) => state === LUCKY);
/** From VIP 4 on, one more in a hundred for every level: for the last level of materials, and for purple wings. */
const LAST_WITHOUT = 3;
export const vipRate = (vip: number): number => Math.max(0, vip - LAST_WITHOUT);
export const mixRate = (color: number, pieces: number, vip = 0): number => (color === BEST_COLOR - 1 ? pieces * chanceIn("rate_compose", 1, 6) + vipRate(vip) : growRate(pieces));
export const growRate = (pieces: number): number => Math.min(100, pieces * chanceIn("rate_compose", 0, 20));
/** The diamond needed for the next hole, by its level. */
export const diamondFor = (holes: number): number => Math.floor(holes / 2) + 1;
export const soulStoneFor = (level: number): number => (level <= 60 ? 1659 : level <= 80 ? 1660 : level <= 100 ? 1661 : 1662);
export const soulWords = (kind: number, amount: number): string => (kind > 0 ? `${SOUL_NAMES[kind] ?? `Thuộc tính ${kind}`} ${amount}%` : "Chưa có");
/** Why the soul of a piece cannot be changed, or nothing. */
export function soulProblem(gear: Owned, craft: Craft): string | undefined {
  if (!gear.bound) return "Trang bị phải khóa.";
  if (gear.color < 3 || (gear.color === 3 && gear.prefix < 5)) return "Cần trang bị tím Trác Việt trở lên.";
  return craft.gear[gear.template]?.[1] || gear.soul ? undefined : "Trang bị này không có linh hồn.";
}

export const mayUse = (level: number, thing: Owned): boolean => levelOf(thing) < TOP_LEVEL || level > TOP_FROM;
/** The best stacks for a recipe. The lowest of the three levels decides the quality, so nothing better than that is spent. */
export function bestFill([, , , level, , needs]: Recipe, things: Things): readonly (Owned | undefined)[] {
  const choices = needs.map(([template, count]) => (count > 0 ? bagOf(things, (one) => one.template === template && one.count >= count && mayUse(level, one)) : []));
  const wanted = needs.map(([, count], index) => (count > 0 ? choices[index]! : undefined)).filter((list) => list !== undefined);
  const lowest = Math.min(...wanted.map((list) => Math.max(-1, ...list.map(({ color }) => color))));
  return choices.map((list) => [...list].filter(({ color }) => color >= lowest).sort((one, two) => one.color - two.color || Number(two.bound) - Number(one.bound))[0]);
}

export interface Asker { ask(call: string, ...args: readonly Value[]): Promise<Dict> }
export type Rates = readonly [green: number, blue: number, purple: number, orange: number];
export interface Mixed { readonly won: boolean; readonly made: number }
export interface SoulChange { readonly kept: boolean; readonly kind: number; readonly amount: number; readonly better: boolean }
/** The server drops the same call when it comes again within about a second. */
const PAUSE = 1200;
export const REFUSED = "Máy chủ không nhận. Hãy kiểm tra lại đồ đã đặt, số lượng và tiền.";

const NOT_ALL_GEMS: Readonly<Record<string, string>> = {
  gold: "Không đủ tiền để tháo hết. Chưa tháo viên nào.", bag: "Túi không đủ chỗ cho tất cả bảo thạch. Chưa tháo viên nào.",
};
/** Taking a gem out costs a fifth of its price. */
export const takingCost = (gems: readonly number[], craft: Craft): number => gems.reduce((sum, gem) => sum + Math.floor((craft.gems[gem]?.[1] ?? 0) / 5), 0);

export class Workshop {
  private readonly last = new Map<string, number>();
  constructor(private readonly session: Asker, private readonly now: () => number = Date.now) {}

  /** Waits until the server listens to this call again. */
  async pause(call: string): Promise<void> {
    const free = Math.max(this.now(), (this.last.get(call) ?? -PAUSE) + PAUSE);
    this.last.set(call, free);
    if (free > this.now()) await new Promise((done) => { setTimeout(done, free - this.now()); });
  }
  async ask(call: string, ...args: readonly Value[]): Promise<Dict> {
    await this.pause(call);
    return this.session.ask(call, ...args);
  }
  private static check(answer: Dict): Dict {
    if (!answer.flag) throw new Error(REFUSED);
    return answer;
  }
  /** The ten holes: -1 is not drilled, 0 is empty, anything else is the gem inside. */
  async holes(gear: number): Promise<readonly number[]> {
    const all = await this.ask("getJewelData", gear);
    return Array.from({ length: HOLES }, (_, index) => Number(all[`t${index + 1}`] ?? -1));
  }
  async dig(gear: number, diamond: number): Promise<void> { Workshop.check(await this.ask("holeDig", diamond, gear)); }
  /** The answer is a bare number, so the holes tell what went in. */
  async setGems(gear: number, gems: ReadonlyMap<number, number>, before: readonly number[]): Promise<readonly number[]> {
    await this.ask("jewelSet", gear, Object.fromEntries([...gems].map(([hole, idx]) => [String(hole), { idx, tempBagFlag: false }])));
    const after = await this.holes(gear);
    if (after.every((gem, index) => gem === before[index])) throw new Error(REFUSED);
    return after;
  }
  async takeGem(gear: number, hole: number): Promise<readonly number[]> {
    await this.ask("jewelDel", gear, hole);
    const after = await this.holes(gear);
    if (after[hole - 1] !== 0) throw new Error("Tháo gỡ bảo thạch thất bại. Cần đủ vàng và một ô trống trong túi.");
    return after;
  }
  /** All gems at once, or none of them. The server tells what is missing. */
  async takeAllGems(gear: number): Promise<readonly number[]> {
    const answer = await this.ask("jewelDelAll", gear);
    if (!answer.flag) throw new Error(NOT_ALL_GEMS[String(answer.refused)] ?? REFUSED);
    return this.holes(gear);
  }
  /** One try, or tries until the wanted number of stars or the end of the stones. */
  async star(gear: number, stone: number, pieces: number, upTo?: number): Promise<{ readonly won: boolean; readonly stars: number }> {
    const answer = upTo === undefined ? await this.ask("starOne", pieces, gear, stone) : await this.ask("starAll", pieces, gear, upTo, stone);
    if (answer.starNum === undefined) throw new Error(REFUSED);
    return { won: answer.flag === true, stars: Number(answer.starNum) };
  }
  async mix(what: "material" | "gem", all: boolean, thing: number, pieces: number): Promise<Mixed> {
    const call = what === "material" ? (all ? "materialMixAll" : "materialMixOne") : all ? "jewelUpdateAll" : "jewelUpdateOne";
    const answer = await this.ask(call, pieces, thing, false);
    if (answer.num === undefined && !answer.flag) throw new Error(REFUSED);
    return { won: answer.flag === true, made: Number(answer.finalNum) || 0 };
  }
  async soul(gear: number, stone: number, part: boolean): Promise<SoulChange> {
    const answer = await this.ask("changeSoul", gear, stone, part ? 2 : 1);
    if (!answer.f) throw new Error(REFUSED);
    const kept = String(answer.type) === "2";
    const [kind, amount] = kept ? [Number(answer.ap), Number(answer.apn)] : [Number(answer.apro), Number(answer.apropnum)];
    return { kept, kind, amount, better: Number(answer.apro) > Number(answer.apropnum) };
  }
  async keepSoul(yes: boolean): Promise<void> {
    const { f } = await this.ask("sureChangeSoul", yes ? 1 : -1);
    if (yes && String(f) !== "true") throw new Error(REFUSED);
  }
  /** The chances of the four qualities, or why nothing can be made. */
  async rates(recipe: number, materials: readonly (Owned | undefined)[]): Promise<Rates | string> {
    const answer = await this.ask("getMakeColor", Workshop.placed(materials), recipe);
    if (Number(answer.flag) === 1) return "Ng.liệu cấp 6 chỉ dùng cho trang bị trên cấp 60.";
    const per = dict(answer.colorPerList);
    return answer.canMake ? [Number(per.makePer1) || 0, Number(per.makePer2) || 0, Number(per.makePer3) || 0, Number(per.makePer4) || 0] : "Chưa đủ nguyên liệu.";
  }
  async make(recipe: number, materials: readonly (Owned | undefined)[]): Promise<void> { Workshop.check(await this.ask("newMake", Workshop.placed(materials), recipe)); }
  private static placed(materials: readonly (Owned | undefined)[]): Dict {
    return Object.fromEntries(materials.flatMap((one, index) => (one ? [[String(index + 1), { tempBagFlag: false, idx: one.id }]] : [])));
  }
}
