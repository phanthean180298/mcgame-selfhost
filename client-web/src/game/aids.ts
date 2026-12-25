/** What helps in the middle of a fight besides skills: medicine from the bag, and another pet. */
import { numberOf } from "./hero.ts";
import { lying, Places, type Owned, type Things } from "./items.ts";
import { inOrder, isFighting, type Pet, type Pets } from "./pets.ts";

/** Life and mana one piece gives back. Brewed medicine gives them for each level of the character. */
export type Potions = Readonly<Record<string, readonly [life: number, mana: number, eachLevel: boolean]>>;
export interface Medicine { readonly thing: Owned; readonly life: number; readonly mana: number }

/** One pile of each kind, the smallest pile first in use, the strongest medicine first in the row. */
export function medicines(things: Things, potions: Potions, level: number): readonly Medicine[] {
  const piles = new Map<number, Owned>();
  for (const thing of lying(things, Places.bag).values()) {
    if (thing.equipment || !potions[thing.template]) continue;
    const known = piles.get(thing.template);
    if (!known || thing.count < known.count) piles.set(thing.template, thing);
  }
  return [...piles.values()].map((thing) => {
    const [life, mana, eachLevel] = potions[thing.template]!;
    const times = eachLevel ? level : 1;
    return { thing, life: life * times, mana: mana * times };
  }).sort((one, two) => Number(two.life > 0) - Number(one.life > 0) || two.life + two.mana - one.life - one.mana);
}
/** Pets that can take the place of the fighting one. */
export const reserves = (pets: Pets): readonly Pet[] => inOrder(pets).filter((pet) => !isFighting(pet) && numberOf(pet, "life") > 0);
