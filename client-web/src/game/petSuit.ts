/** Which lines of a set count on the pet that wears it, as getPetEquSuitNum of the original and petSuitBonuses of the server. */
import type { Owned, Things } from "./items.ts";
import { GEAR, wornBy } from "./petCare.ts";
import type { Pets } from "./pets.ts";

const [LEAST, BEST] = [2, 4];
/** The last two pieces are a set of their own and give every line at once. */
const [TREASURES_FROM, BOTH] = [7, 2];
const LINES = 5;
/** The best colour that so many pieces reach, 0 for none. */
const reached = (colours: readonly number[], pieces: number): number => {
  for (let colour = BEST; colour >= LEAST; colour--) if (colours.filter((one) => one >= colour).length >= pieces) return colour;
  return 0;
};
/** The pieces worn together with this one and of its kind, itself among them. None while no pet wears it. */
export function wornTogether({ id }: Owned, pets: Pets, things: Things): { readonly pieces: readonly Owned[]; readonly whole: boolean } {
  for (const pet of pets.values()) {
    const places = GEAR.map((_, index) => index + 1);
    const at = places.find((place) => id > 0 && wornBy(pet, place) === id);
    if (at === undefined) continue;
    const whole = at >= TREASURES_FROM;
    return { whole, pieces: places.filter((place) => place >= TREASURES_FROM === whole).flatMap((place) => things.get(wornBy(pet, place)) ?? []) };
  }
  return { pieces: [], whole: false };
}
/** The colour each line counts with, 0 where it does not count. */
export const coloursOf = (colours: readonly number[], whole: boolean): readonly number[] => Array.from({ length: LINES }, (_, index) => reached(colours, whole ? BOTH : index + 2));
