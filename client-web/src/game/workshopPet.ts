/** Changing the gear of pets: the prices, which are those of the server, and its calls. */
import { dict } from "./battle.ts";
import { ownedOf, type Bonus, type Owned, type Things } from "./items.ts";
import { inBag, REFUSED, type Craft, type Workshop } from "./workshop.ts";

/** How much more a treasure costs: 0 for the common six places, 1 for one that several pets share, 2 for one of a single pet. */
export type PetRow = readonly [level: number, next: number, rare: 0 | 1 | 2];
export interface Price { readonly item: number; readonly count: number; readonly silver: number; readonly rate: number }
const LEVELS: Readonly<Record<number, number>> = { 40: 5, 60: 10, 80: 15, 100: 20, 120: 25, 140: 50, 160: 50 };
const BINDS: Readonly<Record<number, number>> = { 40: 1, 80: 2, 100: 4, 120: 8, 140: 16, 160: 24 };
const COLORS = [[2334, 1, 80], [2334, 2, 50], [2334, 4, 30], [2335, 8, 20]] as const;
const REROLLS: Readonly<Record<number, number>> = { 3: 1, 4: 4 };
const [LEVEL_ITEM, BIND_ITEM, REROLL_ITEM, REROLL_SILVER] = [2333, 2809, 3491, 30_000];
const [LEVEL_SHARES, SHARES] = [[1, 1.5, 2], [1, 2, 4]] as const;
const silverOf = (level: number): number => level * level * 10;

export type PetWork = "level" | "color" | "bind" | "reroll";
/** What a work costs for this piece, or why it cannot be done. */
export function petPrice(what: PetWork, gear: Owned, craft: Craft): Price | string {
  const [level, next, rare] = craft.pet[gear.template]!;
  if (!gear.bound) return "Trang bị pet phải khóa.";
  if (what === "level") {
    const after = craft.pet[next];
    return after && LEVELS[level] ? { item: LEVEL_ITEM, count: Math.round(LEVELS[level] * LEVEL_SHARES[rare]), silver: silverOf(after[0]), rate: 100 } : "Trang bị đã đạt cấp cao nhất.";
  }
  if (what === "color") {
    const price = COLORS[gear.color];
    return price ? { item: price[0], count: price[1] * SHARES[rare], silver: silverOf(level), rate: price[2] } : "Phẩm chất trang bị đã là tối đa!";
  }
  const count = what === "bind" ? BINDS[level] : REROLLS[gear.color];
  if (!count) return what === "bind" ? "Trang bị này không đổi được thuộc tính khóa." : "Chỉ có trang bị pet màu tím hoặc màu cam mới có thể tái thiết lập thuộc tính";
  return { item: what === "bind" ? BIND_ITEM : REROLL_ITEM, count: count * SHARES[rare], silver: REROLL_SILVER, rate: 100 };
}
const WORN = [1001, 1200] as const;
const isWorn = ({ place }: Owned): boolean => place >= WORN[0] && place <= WORN[1];
/** Pet gear in the bag. Stars also go on gear that a pet wears; the other works are only for the bag. */
export const petGearOf = (things: Things, craft: Craft, worn: boolean): readonly Owned[] =>
  [...things.values()].filter((one) => one.equipment && craft.pet[one.template] !== undefined && (inBag(one) || (worn && isWorn(one)))).sort((one, two) => one.place - two.place);

export interface Reroll { readonly before: readonly Bonus[]; readonly after: readonly Bonus[] }
const SURE = { bind: "surepetEquModBind", reroll: "surePetEquModPre" } as const;

export class PetWorkshop {
  constructor(private readonly work: Workshop) {}
  async level(gear: number, item: number): Promise<void> {
    const answer = await this.work.ask("petEquLevelUp", gear, item);
    if (!answer.flag) throw new Error(String(answer.msg ?? REFUSED));
  }
  /** True when the colour rose. A failed try costs the material too. */
  async color(gear: number, item: number): Promise<boolean> {
    const answer = await this.work.ask("petEquModColor", gear, item);
    if (!answer.flag && !Number(answer.num)) throw new Error(String(answer.msg ?? REFUSED));
    return answer.flag === true;
  }
  /** Rolls new numbers. They count only after `keep`. */
  async roll(what: "bind" | "reroll", gear: number, item: number): Promise<Reroll> {
    const answer = await this.work.ask(what === "bind" ? "petEquModBind" : "petEquModPre", gear, item);
    if (!answer.f) throw new Error(REFUSED);
    if (what === "reroll") return { before: ownedOf(dict(answer.oldIns)).bonuses, after: ownedOf(dict(answer.newIns)).bonuses };
    const pair = (one: string, two: string): readonly Bonus[] => [[Number(answer.mainProp1), Number(answer[one])], [Number(answer.mainProp2), Number(answer[two])]];
    return { before: pair("b1", "b2"), after: pair("b11", "b12") };
  }
  async keep(what: "bind" | "reroll", yes: boolean): Promise<void> {
    const { f } = await this.work.ask(SURE[what], yes ? 1 : -1);
    if (yes && String(f) !== "sure") throw new Error(REFUSED);
  }
}
