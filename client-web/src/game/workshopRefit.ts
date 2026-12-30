/** The other works on gear: next level, quality, signature, element, locked numbers, taking apart and sublimation. The prices and conditions are those of the server. */
import { md5 } from "../net/md5.ts";
import type { Value } from "../net/channel.ts";
import type { Dict } from "./battle.ts";
import { ownedOf, sublimedOf, type Bonus, type Owned, type Things } from "./items.ts";
import { chanceIn } from "./liveRates.ts";
import { bagOf, inBag, levelOf, REFUSED, type Craft, type Need, type Workshop } from "./workshop.ts";

/** Whether the piece takes the attack side of sublimation, and what it is made of, always three places. */
export type RefitRow = readonly [level: number, next: number, attacks: 0 | 1, needs: readonly Need[]];
/** Attack pieces get the first two amounts, the others the last two. The share against one element is in percent. */
export type SublimeRow = readonly [forAttack: number, forDefense: number, rate: number, attack: number, magic: number, life: number, speed: number, share: number];
export const [SUBLIME_DUST, ELEMENT_DUST, ELEMENT_GOLD, TOP_SUBLIME] = [4841, 4842, 5, 50];
const [GREEN, PURPLE, ORANGE, BEST] = [1, 3, 4, 5];
const TOP_MATERIAL_FROM = 61;
const SUBLIME_FROM = 50;
const NO_RECIPE = "Trang bị này không có công thức chế tạo.";
const MUST_LOCK = "Trang bị phải khóa.";
const TAKE_OFF = "Phân giải làm mất hẳn trang bị, hãy tháo xuống túi trước.";
const usable = (needs: readonly Need[]): boolean => needs.some(([, count]) => count > 0);

export type Way = "level" | "quality";
const targetOf = (way: Way, gear: Owned, craft: Craft): RefitRow | undefined => { const row = craft.refits[gear.template]; return way === "level" ? craft.refits[row?.[1] ?? 0] : row; };
export function wayProblem(way: Way, gear: Owned, craft: Craft): string | undefined {
  if (!gear.bound) return MUST_LOCK;
  if (gear.color < PURPLE) return "Cần trang bị tím trở lên.";
  const target = targetOf(way, gear, craft);
  if (!target) return "Trang bị đã đạt cấp cao nhất.";
  return usable(target[3]) ? undefined : NO_RECIPE;
}
/** The levels of material that a piece takes. Orange gear does not go back to purple, and the best material is for high gear. */
export function wayLevels(way: Way, gear: Owned, craft: Craft): readonly number[] {
  const level = targetOf(way, gear, craft)?.[0] ?? 0;
  return [...(way === "level" && gear.color < ORANGE ? [4] : []), 5, ...(level >= TOP_MATERIAL_FROM ? [6] : [])];
}
export function wayWords(way: Way, gear: Owned, material: number): string {
  const orange = gear.color >= ORANGE;
  if (material === 4) return "Thành trang bị tím, giảm 1 sao.";
  if (material === 5) return `${orange ? "Giữ nguyên phẩm chất cam" : "Thành trang bị tím Trác Việt"}${way === "quality" ? ", giảm 1 sao" : ""}.`;
  return orange && gear.prefix >= BEST ? "Giữ nguyên phẩm chất cam Trác Việt." : "Thành trang bị cam.";
}
export const waySilver = (way: Way, gear: Owned, craft: Craft): number => (targetOf(way, gear, craft)?.[0] ?? 0) ** 2 * 10;
export const wayNeeds = (way: Way, gear: Owned, craft: Craft): readonly Need[] => targetOf(way, gear, craft)?.[3] ?? [];
/** One pile of the chosen level for every need. Two needs of one kind may share a pile that holds enough for both. Locked ones go first, because the gear is locked anyway. */
export function pilesAt(needs: readonly Need[], level: number, things: Things): readonly (Owned | undefined)[] {
  const used = new Map<number, number>();
  return needs.map(([template, count]) => {
    if (count <= 0) return undefined;
    const pile = [...bagOf(things, (one) => one.template === template && levelOf(one) === level && one.count - (used.get(one.id) ?? 0) >= count)].sort((one, two) => Number(two.bound) - Number(one.bound))[0];
    if (pile) used.set(pile.id, (used.get(pile.id) ?? 0) + count);
    return pile;
  });
}
export const isPaid = (needs: readonly Need[], piles: readonly (Owned | undefined)[]): boolean => usable(needs) && needs.every(([, count], index) => count <= 0 || piles[index] !== undefined);

export type Small = "name" | "element" | "bind";
export interface SmallPrice { readonly template: number; readonly least: number; readonly silver: number }
const SMALL: Readonly<Record<Small, { readonly place: number; readonly least: number; readonly silver: number; readonly color: number; readonly poor: string }>> = {
  name: { place: 2, least: 4, silver: 10_000, color: PURPLE, poor: "Cần trang bị tím trở lên." },
  element: { place: 0, least: 5, silver: 30_000, color: 0, poor: "" },
  bind: { place: 1, least: 5, silver: 30_000, color: GREEN, poor: "Trang bị trắng không có thuộc tính khóa." },
};
export function smallPrice(what: Small, gear: Owned, craft: Craft): SmallPrice | string {
  const { place, least, silver, color, poor } = SMALL[what];
  if (!gear.bound) return MUST_LOCK;
  if (gear.color < color) return poor;
  const template = craft.refits[gear.template]?.[3][place]?.[0] ?? 0;
  return template > 0 ? { template, least, silver } : NO_RECIPE;
}

/** What comes back when a piece is taken apart, or why it cannot be. Materials are one level below those that make the quality. */
export function partsOf(gear: Owned, craft: Craft): { readonly color: number; readonly needs: readonly Need[] } | string {
  if (!inBag(gear)) return TAKE_OFF;
  if (gear.color < GREEN) return "Cần trang bị xanh lục trở lên.";
  const needs = (craft.refits[gear.template]?.[3] ?? []).filter(([, count]) => count > 0);
  if (needs.length === 0) return NO_RECIPE;
  return { color: gear.color >= ORANGE ? 4 : gear.color === PURPLE ? (gear.prefix >= BEST ? 3 : 2) : gear.color - 1, needs };
}

const rowsFor = (craft: Craft, pet: boolean): readonly SublimeRow[] => craft.sublime[pet ? "pet" : "gear"];
const canSublime = (gear: Owned, craft: Craft, pet: boolean): string | undefined => {
  if (!gear.bound) return MUST_LOCK;
  if (pet) return gear.color >= PURPLE ? undefined : "Cần trang bị pet tím trở lên.";
  return (craft.refits[gear.template]?.[0] ?? 0) >= SUBLIME_FROM && gear.color >= ORANGE && gear.prefix >= BEST ? undefined : `Cần trang bị cam Trác Việt cấp ${SUBLIME_FROM} trở lên.`;
};
export function sublimePrice(gear: Owned, craft: Craft, pet: boolean): { readonly count: number; readonly rate: number } | string {
  const problem = canSublime(gear, craft, pet);
  if (problem) return problem;
  const row = rowsFor(craft, pet)[gear.sublime?.level ?? 0];
  if (!row) return "Trang bị đã đạt cấp thăng hoa cao nhất";
  return { count: row[craft.refits[gear.template]?.[2] ? 0 : 1], rate: Math.min(100, chanceIn(pet ? "rate_sublime_pet" : "rate_sublime", gear.sublime?.level ?? 0, row[2]) + (gear.sublime?.bonus ?? 0)) };
}
export const elementProblem = (gear: Owned, craft: Craft, pet: boolean): string | undefined => canSublime(gear, craft, pet) ?? (gear.sublime?.level ? undefined : "Đặt trang bị đã thăng hoa");
const [ATTACK, MAGIC, LIFE, SPEED] = [4, 5, 1, 11];
/** What a level of sublimation gives this piece. */
export function sublimeGift(gear: Owned, level: number, craft: Craft, pet: boolean): { readonly all: readonly Bonus[]; readonly share: number; readonly attacks: boolean } {
  const row = rowsFor(craft, pet)[level - 1];
  const attacks = craft.refits[gear.template]?.[2] === 1;
  if (!row) return { all: [], share: 0, attacks };
  return { all: attacks ? [[ATTACK, row[3]], [MAGIC, row[4]]] : [[LIFE, row[5]], [SPEED, row[6]]], share: row[7], attacks };
}

export class RefitWorkshop {
  constructor(private readonly work: Workshop) {}
  private async must(call: string, ...args: readonly Value[]): Promise<Dict> {
    const answer = await this.work.ask(call, ...args);
    if (!answer.f) throw new Error(REFUSED);
    return answer;
  }
  private async keep(call: string, yes: boolean, done: Value): Promise<void> {
    const { f } = await this.work.ask(call, yes ? 1 : -1);
    if (yes && f !== done) throw new Error(REFUSED);
  }
  private static order(gear: number, piles: readonly (Owned | undefined)[]): Dict {
    return { e: gear, ...Object.fromEntries(piles.flatMap((pile, index) => (pile ? [[`i${index + 1}`, { idx: pile.id, flag: false }]] : []))) };
  }
  async level(gear: number, piles: readonly (Owned | undefined)[]): Promise<void> { await this.must("changeLevel", RefitWorkshop.order(gear, piles)); }
  /** Rolls a new quality. It counts only after `keepQuality`. */
  async quality(gear: number, piles: readonly (Owned | undefined)[]): Promise<{ readonly before: Owned; readonly after: Owned }> {
    const { oldEquIns, equIns } = await this.must("changePrefix", RefitWorkshop.order(gear, piles));
    return { before: ownedOf(oldEquIns!), after: ownedOf(equIns!) };
  }
  keepQuality(yes: boolean): Promise<void> { return this.keep("sureChangePrefix", yes, true); }
  async name(gear: number, material: number): Promise<void> { await this.must("changeName", gear, material, false); }
  async element(gear: number, material: number): Promise<number> { return Number((await this.must("changeElement", gear, material, false)).e); }
  keepElement(yes: boolean): Promise<void> { return this.keep("sureChangeElement", yes, "true"); }
  async bind(gear: number, material: number): Promise<readonly Bonus[]> {
    const { mainProp1, b11, mainProp2, b12 } = await this.must("changeBind", gear, material, false);
    return ([[Number(mainProp1), Number(b11)], [Number(mainProp2), Number(b12)]] as const).filter(([prop]) => prop > 0);
  }
  keepBind(yes: boolean): Promise<void> { return this.keep("sureChangeBind", yes, "sure"); }
  /** The answer says nothing, so the caller looks whether the piece is gone. */
  async apart(gear: number, second: string): Promise<void> { await this.work.ask("equResolve", gear, md5(second)); }

  private static sublimed(answer: Dict): { readonly level: number; readonly element: number } {
    const state = answer.itemId === undefined ? undefined : sublimedOf(answer.flagStr);
    if (!state) throw new Error(REFUSED);
    return state;
  }
  async sublime(gear: number, dust: number, pet: boolean): Promise<number> { return RefitWorkshop.sublimed(await this.work.ask(pet ? "sublimePetEquip" : "sublimeEquip", gear, dust, false)).level; }
  async turn(gear: number, dust: number, element: number, pet: boolean): Promise<void> { RefitWorkshop.sublimed(await this.work.ask(pet ? "restrainPetEquip" : "restrainEquip", gear, dust, element, false)); }
  /** Without dust the server takes gold. The player has agreed to the price before this call. */
  async turnForGold(gear: number, element: number, pet: boolean): Promise<void> { RefitWorkshop.sublimed(await this.work.ask(pet ? "onValidateRestrainPet" : "onValidateRestrain", gear, element)); }
}
