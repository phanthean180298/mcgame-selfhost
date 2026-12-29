/** The rules of the bag, as the original has them: its pages, and what may be done with a thing. */
import type { Dict } from "./battle.ts";
import { Places, placesOf, type Owned, type Things } from "./items.ts";
import { SPECIALS } from "./special.ts";

export interface Page { readonly name: string; readonly places: readonly number[]; readonly open: boolean }
const PAGE_SIZE = 30;
export const BAG_PAGES = 20;
const BAG = placesOf(Places.bag);
const range = (first: number, count: number): readonly number[] => Array.from({ length: count }, (_, index) => first + index);

/** Twenty pages for everything (the original had seven), then one for quest things and one for pet things. Only the twenty are opened bit by bit. */
export function pagesOf(self: Dict): readonly Page[] {
  const open = Math.min(BAG_PAGES, Math.max(1, Number(self.bagSlotNum ?? 1) || 1));
  return [
    ...range(0, BAG_PAGES).map((index) => ({ name: String(index + 1), places: BAG.slice(index * PAGE_SIZE, (index + 1) * PAGE_SIZE), open: index < open })),
    { name: "N.vụ", places: range(Places.quest[0], PAGE_SIZE), open: true },
    { name: "Pet", places: range(Places.pet[0], PAGE_SIZE), open: true },
  ];
}
/** The first empty place, on the page of the thing if it has one. */
export function freePlace(things: Things, pages: readonly Page[], near: number): number | undefined {
  const taken = new Set([...things.values()].map(({ place }) => place));
  const open = pages.slice(0, BAG_PAGES).filter((page) => page.open);
  const own = pages.filter(({ places }) => places.includes(near));
  return [...own, ...open].flatMap(({ places }) => places).find((place) => !taken.has(place));
}

export type Use = "wear" | "one" | "many" | "ask" | "target" | "invitation" | "redPacket" | "special" | "missing";
const TARGET_TYPE = 520;
const RESET_POINTS = new Set([995, 1475]);
/** Things the original uses several of at once: BATCH_ITEM_LIST and the list in Player.useItem. */
const MANY = new Set([
  6232, 6286, 2336, 5354, 4884, 6515, 6562, 6733, 643, 961, 962, 964, 1076, 1585, 1586, 1587, 1836, 2908, 3339, 3815, 3816, ...range(0, 17).map((step) => 4196 + step * 5),
  4551, 4571, 4591, 4673, 4724, 4838, 4839, 4886, 4905, 4906, 5215, 5216, 5256, 5343, ...range(5375, 323), 5948, 5949, 5967, 5968,
]);
/** The divorce card: the server cannot do this yet. */
const MISSING = new Set([122]);
const INVITATIONS = new Set([1691, 1692, 1693]);
const RED_PACKET = 1710;

/** How a thing is used by the character, or nothing if the original does not allow it. */
export function useOf(thing: Owned, use: number, type: number): Use | undefined {
  if (use !== 1 && use !== 3) return undefined;
  if (thing.equipment) return "wear";
  if (type === TARGET_TYPE) return "target";
  if (RESET_POINTS.has(thing.template)) return "ask";
  if (MISSING.has(thing.template)) return "missing";
  if (SPECIALS.has(thing.template)) return "special";
  if (INVITATIONS.has(thing.template)) return "invitation";
  if (thing.template === RED_PACKET) return "redPacket";
  return usesMany(thing) ? "many" : "one";
}
export const usesMany = ({ count, template }: Owned): boolean => count > 1 && MANY.has(template);
/** The kinds of things that are bags and boxes. */
const BOX_TYPES = new Set([508, 509, 550]);
export const isBox = (thing: Owned, type: number): boolean => !thing.equipment && BOX_TYPES.has(type);
/** Whether more of the same kind, with the same lock, lie in the bag. Many boxes do not stack, so all piles count. */
export const hasMore = (things: Things, { template, bound, place }: Owned): boolean =>
  BAG.includes(place) && [...things.values()].filter((one) => !one.equipment && one.template === template && one.bound === bound && BAG.includes(one.place)).reduce((sum, { count }) => sum + count, 0) > 1;
export const forPet = (use: number): boolean => use === 2 || use === 3;

/** Why the character may not use a thing yet, in the words of the original. */
export function hindrance(self: Dict, level: number, classes: readonly number[]): string | undefined {
  if (Number(self.level ?? 0) < level) return "Cấp độ bạn chưa đủ!";
  return classes.length > 0 && !classes.includes(Number(self.classId)) ? "Nghề nghiệp bạn không phù hợp!" : undefined;
}

/** A bag that lets the player pick what comes out. */
export interface Choice { readonly at: number; readonly equipment: boolean; readonly pet: boolean; readonly template: number; readonly count: number; readonly quality: number }
export interface Choices { readonly bag: number; readonly picks: number; readonly list: readonly Choice[] }
const [EQUIPMENT_KIND, PET_KIND] = [19, 12];
export function choicesOf(all: Dict, bag: number): Choices {
  const list = Object.entries((all.packItemList ?? {}) as Readonly<Record<string, Dict>>).map(([at, { ti, ii, n, q }]) => ({
    at: Number(at), equipment: Number(ti) === EQUIPMENT_KIND, pet: Number(ti) === PET_KIND, template: Number(ii), count: Number(n) || 1, quality: Number(q) || 0,
  }));
  return { bag, picks: Number(all.packGetNum) || 1, list };
}
