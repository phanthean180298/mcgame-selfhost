/** Lists and places of pets that several pet windows share. */
import { numberOf } from "../game/hero.ts";
import { looksOf, nameOf, type Pet } from "../game/pets.ts";
import { growthOf, isLocked, rankOf } from "../game/petTraining.ts";
import { portraitOf } from "../world/look.ts";
import { make } from "./dom.ts";
import type { Item, Quality } from "./frame.ts";

const QUALITIES: readonly Quality[] = ["common", "green", "blue", "purple", "orange"];
const hundredths = (value: number): string => String(Math.round(value * 100) / 100);

/** A pet as it lies in a place. */
export const petItem = (pet: Pet): Item => ({ name: nameOf(pet), picture: portraitOf(String(looksOf(pet).iconCode ?? "")) ?? "", quality: QUALITIES[rankOf(pet)]!, count: 1 });
/** A line of a list: the name in the colour of the pet, its level and its growth. */
export function petLine(pet: Pet, on: boolean, press: () => void): HTMLElement {
  const one = make("button", "pet-line", make("b", "", nameOf(pet)), make("small", "", `Cấp ${numberOf(pet, "level")} · ${hundredths(growthOf(pet))}${isLocked(pet) ? " · khóa" : ""}`));
  one.type = "button";
  one.dataset.growth = String(rankOf(pet));
  one.ariaPressed = String(on);
  one.ariaCurrent = String(on);
  one.addEventListener("click", press);
  return one;
}
