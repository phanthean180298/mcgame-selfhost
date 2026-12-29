/** The things a character owns. The bag, the shop and the character window all read them from here. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";
import { extrasOf, type Extras } from "./gearExtras.ts";

/** One number an item adds, such as 1257 life. */
export type Bonus = readonly [prop: number, amount: number];
/** The state of sublimation: its level, what failed tries added to the next chance, and the element it works against (0 for none). */
export interface Sublimed { readonly level: number; readonly bonus: number; readonly element: number }
export interface Owned {
  readonly id: number;
  readonly equipment: boolean;
  /** The number in the item table or, for equipment, in the equipment table. */
  readonly template: number;
  readonly place: number;
  readonly count: number;
  /** Colour of a piece of equipment: 0 white to 5 red. Other items have theirs in the item table. */
  readonly color: number;
  readonly stars: number;
  /** Which word stands before the name of equipment, 0 for none. */
  readonly prefix: number;
  readonly bound: boolean;
  readonly bonuses: readonly Bonus[];
  /** The locked talent of good equipment and its percent. */
  readonly soul?: Bonus;
  /** Shares of the main numbers in percent, which count only while the thing is locked. */
  readonly fixed?: readonly Bonus[];
  /** How many of the bonuses, from the first, are main numbers. Those grow with the stars. */
  readonly mains?: number;
  /** The gem in every drilled hole, 0 where it is empty. */
  readonly gems?: readonly number[];
  readonly element?: number;
  /** Sublimation, Kỳ Linh and the like. */
  readonly extras?: Extras;
  readonly endure?: readonly [left: number, most: number];
  readonly maker?: string;
  readonly sublime?: Sublimed;
  /** When it is gone, in milliseconds. */
  readonly until?: number;
}
export type Things = ReadonlyMap<number, Owned>;

/** Places are numbered through: worn, chest, bag, quest things, pet things. First and last of each row of places: the bag and the chest have a second row for the pages the original did not have. The artifacts are worn places 15 to 20. */
export const Places = { worn: [1, 22], chest: [301, 450, 4001, 4450], bag: [2101, 2310, 3001, 3390], quest: [2311, 2340], pet: [2341, 2370], petWorn: [1001, 1200] } as const;
export const isWithin = (place: number, range: readonly number[]): boolean => range.some((first, index) => index % 2 === 0 && place >= first && place <= range[index + 1]!);
/** All places of a range, in order. */
export const placesOf = (range: readonly number[]): readonly number[] =>
  range.flatMap((first, index) => (index % 2 === 0 ? Array.from({ length: range[index + 1]! - first + 1 }, (_, step) => first + step) : []));
const EQUIPMENT_TABLE = 18;
const FIXED = [["mainProp1", "bindMainPropNum1"], ["mainProp2", "bindMainPropNum2"]] as const;
const MAINS = [["mainProp1", "mainPropNum1"], ["mainProp2", "mainPropNum2"]] as const;
const HOLES = Array.from({ length: 10 }, (_, index) => `t${index + 1}`);
const BONUSES = [...MAINS, ["prop1", "propNum1"], ["prop2", "propNum2"]] as const;

/** The server keeps this state as JSON text. */
export function sublimedOf(text: Value | undefined): Sublimed | undefined {
  if (typeof text !== "string" || !text.startsWith("{")) return undefined;
  try {
    const { sublimeId, sublimeAdd, sublimeElement } = JSON.parse(text) as Readonly<Record<string, unknown>>;
    return { level: Number(sublimeId) || 0, bonus: Number(sublimeAdd) || 0, element: Number(sublimeElement) || 0 };
  } catch { return undefined; }
}
export function ownedOf(value: Value): Owned {
  const about = dict(value);
  const count = (key: string): number => Number(about[key] ?? 0) || 0;
  const pairs = (names: readonly (readonly [string, string])[]): readonly Bonus[] => names.map(([prop, amount]) => [count(prop), count(amount)] as const).filter(([prop, amount]) => prop > 0 && amount > 0);
  const fixed = pairs(FIXED);
  const equipment = count("type") === EQUIPMENT_TABLE;
  const sublime = equipment ? sublimedOf(about.flag) : undefined;
  return {
    id: count("id"), equipment, template: count("tid"), place: count("sid"), count: count("stackNum") || 1,
    color: Math.max(0, count("color")), stars: count("upgradeNum"), prefix: Math.max(0, count("preNameType")), bound: about.binded === true || count("binded") > 0,
    bonuses: pairs(BONUSES), ...(fixed.length > 0 ? { fixed } : {}),
    ...(equipment ? { mains: pairs(MAINS).length, gems: HOLES.map((hole) => Number(about[hole] ?? -1)).filter((gem) => gem >= 0), element: count("element"), extras: extrasOf(about), endure: [count("endureLeft"), count("endureMax")] as const } : {}),
    ...(sublime ? { sublime } : {}), ...(about.maker ? { maker: String(about.maker) } : {}), ...(count("t") > 0 ? { until: count("t") } : {}),
    ...(count("activeProp") > 0 ? { soul: [count("activeProp"), count("activePropNum")] as const } : {}),
  };
}
export const thingsOf = (all: Value | undefined): Things => new Map(listOf(all).map(ownedOf).map((one) => [one.id, one]));
/** What lies in a range of places, by place. */
export const lying = (all: Things, range: readonly number[]): ReadonlyMap<number, Owned> =>
  new Map([...all.values()].filter(({ place }) => isWithin(place, range)).map((one) => [one.place, one]));

const change = (all: Things, id: number, news: Partial<Owned>): Things => {
  const one = all.get(id);
  return one ? new Map([...all, [id, { ...one, ...news }]]) : all;
};
const without = (all: Things, id: number): Things => new Map([...all].filter(([other]) => other !== id));

/** What each message of the server does to the things. */
export const CHANGES: Readonly<Record<string, (all: Things, ...parts: readonly Value[]) => Things>> = {
  onInitSlot: (_, every) => thingsOf(every),
  onAddCharactorSlot: (all, value) => { const one = ownedOf(value!); return one.id > 0 ? new Map([...all, [one.id, one]]) : all; },
  onDelCharactorSlot: (all, id) => without(all, Number(id)),
  /** A thing of a locked trade leaves its place, and gets it back when the trade ends without a deal. */
  onSetSlotSid: (all, id, to) => change(all, Number(id), { place: Number(to) }),
  onUpChaSlotStackNum: (all, id, count) => change(all, Number(id), { count: Number(count) }),
  onMoveItem: (all, _, to, id) => change(all, Number(id), { place: Number(to) }),
  onMoveItemNum: (all, _, id, count) => change(all, Number(id), { count: Number(count) }),
  onStackItemInto: (all, _from, _to, id, into, count) => change(without(all, Number(id)), Number(into), { count: Number(count) }),
  onSwapItem: (all, from, to) => {
    const [one, two] = [Number(from), Number(to)];
    return new Map([...all].map(([id, thing]) => [id, thing.place === one ? { ...thing, place: two } : thing.place === two ? { ...thing, place: one } : thing]));
  },
  onItemSort: (all, moves) => {
    const news = new Map(listOf(moves).map(dict).map(({ oldId, newId, stackNum }) => [Number(oldId), { place: Number(newId), count: Number(stackNum) }]));
    return new Map([...all].map(([id, thing]) => [id, { ...thing, ...news.get(thing.place) }]));
  },
};
