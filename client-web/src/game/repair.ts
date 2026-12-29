/** Strength that divine weapons lose in fights, and the stones that give it back. */
import { isWithin, Places, type Owned, type Things } from "./items.ts";

const DARK_BLUE_STONE = 2330;
/** So much strength comes back for one stone. */
export const PER_STONE = 500;
/** The places where divine weapons are worn. */
export const ARTIFACT_PLACES = [15, 20] as const;
export const isArtifact = (place: number): boolean => isWithin(place, ARTIFACT_PLACES);
export const worn = ({ endure }: Owned): number => (endure ? Math.max(0, endure[1] - endure[0]) : 0);
/** The piles of stones that hold enough together, the bound ones first. Nothing when there are too few. */
export function stonesFor(things: Things, count: number): readonly number[] | undefined {
  const piles = [...things.values()].filter(({ equipment, template, place }) => !equipment && template === DARK_BLUE_STONE && isWithin(place, Places.bag)).sort((one, two) => Number(two.bound) - Number(one.bound));
  const chosen: number[] = [];
  let found = 0;
  for (const { id, count: size } of piles) {
    if (found >= count) break;
    chosen.push(id);
    found += size;
  }
  return found >= count && count > 0 ? chosen : undefined;
}
