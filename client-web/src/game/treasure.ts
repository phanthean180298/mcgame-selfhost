/** Treasure maps: an unidentified map becomes an identified one, and that one is opened wherever the player stands. */
import type { Owned, Things } from "./items.ts";
import { idOf, type Pet } from "./pets.ts";

const IDENTIFIED: Readonly<Record<number, number>> = { 41: 3388, 42: 3389 };
const READY = new Set(Object.values(IDENTIFIED));
export const isTreasureMap = ({ equipment, template }: Owned): boolean => !equipment && (template in IDENTIFIED || READY.has(template));
export const isIdentified = ({ template }: Owned): boolean => READY.has(template);
/** What a map is once it is identified. */
export const readyKind = ({ template }: Owned): number => IDENTIFIED[template] ?? template;
export const readyMaps = (things: Things, kind: number): readonly Owned[] => [...things.values()].filter((one) => !one.equipment && one.template === kind);

/** Things that are in the bag now and were not before, with how many more there are. Piles of one kind count together. */
export function gainedThings(before: Things, after: Things): readonly Owned[] {
  const kindOf = ({ equipment, template, color, bound, id }: Owned): string => (equipment ? `e${id}` : `${template}/${color}/${bound}`);
  const counts = new Map<string, number>();
  for (const one of before.values()) counts.set(kindOf(one), (counts.get(kindOf(one)) ?? 0) - one.count);
  const now = new Map<string, Owned>();
  for (const one of after.values()) { counts.set(kindOf(one), (counts.get(kindOf(one)) ?? 0) + one.count); now.set(kindOf(one), one); }
  return [...now].flatMap(([kind, one]) => { const count = counts.get(kind)!; return count > 0 ? [{ ...one, count }] : []; });
}
export const gainedPets = (before: ReadonlyMap<number, Pet>, after: ReadonlyMap<number, Pet>): readonly Pet[] => [...after.values()].filter((pet) => !before.has(idOf(pet)));
