/** What helps in the middle of a fight besides skills: medicine from the bag, and another pet. */
import { isOurs, type Standing } from "./battle.ts";
import { numberOf } from "./hero.ts";
import { lying, Places, type Owned, type Things } from "./items.ts";
import { inOrder, isFighting, type Pet, type Pets } from "./pets.ts";

/** Life and mana one piece gives back. Brewed medicine gives them for each level of the character. */
export type Potions = Readonly<Record<string, readonly [life: number, mana: number, eachLevel: boolean]>>;
/** Who an item of a fight works on: any living friend, a living character, or a fallen friend. */
export type Drinker = "friend" | "hero" | "fallen";
export interface Medicine { readonly thing: Owned; readonly life: number; readonly mana: number; readonly on: Drinker }
/** Items a fight takes besides plain medicine: shields, cleansing water, spirit, traps, the one that wakes the fallen. The server has the same list in battle_items.go. */
const WAKES = 1037;
const FOR_HEROES: ReadonlySet<number> = new Set([2427, 2430, 2431, 2568, 2569, 789, 805, 1481, 790, 1480, 29, 3399, 3400]);
const SPECIAL: ReadonlySet<number> = new Set([WAKES, ...FOR_HEROES, 1136, 1137, 1138, 1890, 3231, 2075, 2076, 2432, 2433, 2434, 2567, 2684, 2570, 2437, 2685, 2435, 2436, 2682, 2683, 2438, 2439, 2686, 2687, 2503, 3032, 3829, 3297, 3299]);
export const drinkerOf = (template: number): Drinker => (template === WAKES ? "fallen" : FOR_HEROES.has(template) ? "hero" : "friend");
/** Places of those an item may go to. */
export const drinkersOf = (on: Drinker, all: readonly Standing[], guest: boolean): readonly number[] =>
  all.filter(({ about, alive }) => isOurs(about.place, guest) && alive === (on !== "fallen") && (on !== "hero" || about.kind === "hero")).map(({ about }) => about.place);

/** One pile of each kind, the smallest pile first in use, the strongest medicine first in the row. */
export function medicines(things: Things, potions: Potions, level: number): readonly Medicine[] {
  const piles = new Map<number, Owned>();
  for (const thing of lying(things, Places.bag).values()) {
    if (thing.equipment || !(potions[thing.template] || SPECIAL.has(thing.template))) continue;
    const known = piles.get(thing.template);
    if (!known || thing.count < known.count) piles.set(thing.template, thing);
  }
  return [...piles.values()].map((thing) => {
    const [life, mana, eachLevel] = potions[thing.template] ?? [0, 0, false];
    const times = eachLevel ? level : 1;
    return { thing, life: life * times, mana: mana * times, on: drinkerOf(thing.template) };
  }).sort((one, two) => Number(two.life > 0) - Number(one.life > 0) || two.life + two.mana - one.life - one.mana);
}
/** Pets that can take the place of the fighting one. */
export const reserves = (pets: Pets): readonly Pet[] => inOrder(pets).filter((pet) => !isFighting(pet) && numberOf(pet, "life") > 0);
