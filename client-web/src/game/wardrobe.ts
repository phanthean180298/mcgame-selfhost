/** The wardrobe: which clothes and flyers are activated, the sets and pieces one has, and the calls that change them. */
import type { Value } from "../net/channel.ts";
import { dict, listOf, type Dict } from "./battle.ts";
import type { Session } from "./session.ts";

export const DressKind = { clothes: 1, flyer: 2 } as const;
export const SetType = { whole: 1, piece: 2 } as const;
/** Gold for one crystal and one jewel, when they are bought with the dress. */
const CRYSTAL_PRICE = 1;
const JEWEL_PRICE = 5;
const FREE_DRAWS = 1;
export const SWAPS = 3;
const REFUSED = "onSystemMidMsgOrNote";

export interface Dress {
  readonly id: number; readonly kind: number; readonly name: string; readonly gear: number; readonly set: number; readonly crystals: number; readonly jewels: number;
  readonly gives: readonly (readonly [kind: number, amount: number])[];
  /** Clothes: the figure of a man and of a woman. Flyers: the part behind and the part before the figure. */
  readonly looks: readonly [string, string];
}
export interface DressSet { readonly name: string; readonly words: string; readonly picture: string; readonly color: number; readonly type: number; readonly kind: number; readonly score: number; readonly place: number }
export interface WardrobeData {
  readonly dresses: readonly Dress[]; readonly sets: Readonly<Record<string, DressSet>>;
  readonly pictures: { readonly crystal: string; readonly jewel: string; readonly free: string; readonly gold: string; readonly ten: string };
  readonly rules: readonly [drawing: string, swapping: string];
}
export type Pile = readonly [set: number, count: number];
export interface Closet { readonly active: ReadonlySet<number>; readonly sets: ReadonlyMap<number, number>; readonly crystals: number; readonly jewels: number; readonly score: number; readonly freeDraws: number; readonly shown: ReadonlySet<number> }

const pairs = (value: Value | undefined): readonly (readonly [number, number])[] => Object.entries(dict(value ?? null)).map(([id, count]) => [Number(id), Number(count)] as const);
/** The server keeps the whole closet as one text. */
export function closetOf(words: Value | undefined): Closet {
  const about: Dict = typeof words === "string" && words ? dict(JSON.parse(words) as Value) : dict(words ?? null);
  const bag = dict(about.bag ?? null);
  return {
    active: new Set(pairs(about.book).filter(([, on]) => on > 0).map(([id]) => id)), sets: new Map(pairs(about.recipe).filter(([, count]) => count > 0)),
    crystals: Number(bag.crystal ?? 0), jewels: Number(bag.jewel ?? 0), score: Math.max(0, Number(about.score ?? 0)), freeDraws: Math.max(0, FREE_DRAWS - Number(about.extract ?? 0)),
    shown: new Set([about.fakeDressId, about.fakeFlyDressId].map((id) => Number(id ?? 0)).filter((id) => id > 0)),
  };
}
export function givenBy(dresses: readonly Dress[], { active }: Closet): ReadonlyMap<number, number> {
  const all = new Map<number, number>();
  for (const { id, gives } of dresses) if (active.has(id)) for (const [kind, amount] of gives) all.set(kind, (all.get(kind) ?? 0) + amount);
  return all;
}
export const goldFor = ({ crystals, jewels }: Dress, have: Closet): number => Math.max(0, crystals - have.crystals) * CRYSTAL_PRICE + Math.max(0, jewels - have.jewels) * JEWEL_PRICE;
/** What one has for a dress: its set, or all it needs. */
export function readiness({ set, crystals, jewels }: Dress, have: Closet): "none" | "set" | "all" {
  if (!have.sets.has(set)) return "none";
  return have.crystals >= crystals && have.jewels >= jewels ? "all" : "set";
}
export const pilesOf = ({ sets }: DressBook, closet: Closet, type: number): readonly Pile[] => [...closet.sets].filter(([id]) => sets[id]?.type === type);
type DressBook = Pick<WardrobeData, "sets">;

const pilesIn = (value: Value | undefined): readonly Pile[] => listOf(value).map(dict).map(({ recipeId, num, recipeNum }) => [Number(recipeId), Number(num ?? recipeNum ?? 1)]);
export class Wardrobe {
  constructor(private readonly session: Session) {}
  get closet(): Closet { return closetOf(this.session.self.dressInfo); }

  /** Calls answered with the closet alone. */
  private async change(call: string, ...args: readonly Value[]): Promise<void> { this.keep(await this.session.askUnless(REFUSED, call, ...args)); }
  private keep(info: Value | undefined): void { if (typeof info === "string" && info) this.session.learnSouls({ dressInfo: info }); }
  /** Also starts a new day of free draws. */
  open(): Promise<void> { return this.change("checkSameDay"); }
  activate(dress: number, buys: boolean): Promise<void> { return buys ? this.change("ensureBuyActive", dress) : this.change("activeDress", dress, false); }
  receive(dress: number): Promise<void> { return this.change("recieveGoods", dress); }
  joinAll(): Promise<void> { return this.change("makeAllChips"); }
  exchange(set: number): Promise<void> { return this.change("exchangeRecipe", set); }
  /** Shows clothes or a flyer over what is really worn, or stops that. */
  show({ id, kind, looks }: Dress, isWoman: boolean, on: boolean): Promise<void> {
    const call = `${on ? "set" : "unset"}Fake${kind === DressKind.clothes ? "" : "Flyer"}Dress`;
    return this.change(call, id, ...(kind === DressKind.clothes ? [Number(looks[isWoman ? 1 : 0])] : looks.map(Number)));
  }
  async draw(call: "freeExtractRecipe" | "goldExtractRecipe" | "tenExtractRecipe" | "ssdExtractRecipe" | "largessdExtractRecipe"): Promise<readonly Pile[]> { return this.won(await this.session.askUnless(REFUSED, call)); }
  async swap(sets: readonly number[], all: boolean): Promise<readonly Pile[]> { return this.won(await this.session.askUnless(REFUSED, all ? "transformAllRecipe" : "transformRecipe", [...sets])); }
  private won(answer: Value): readonly Pile[] {
    const about = dict(answer);
    this.keep(about.dressInfo);
    return about.recipeId === undefined ? pilesIn(about.planArr ?? about.produceArr) : [[Number(about.recipeId), Number(about.recipeNum ?? 1)]];
  }
}
