/** Lists and places of pets that several pet windows share. */
import { numberOf } from "../game/hero.ts";
import { looksOf, nameOf, type Pet } from "../game/pets.ts";
import { growthOf, isLocked, rankOf } from "../game/petTraining.ts";
import { portraitOf } from "../world/look.ts";
import { make } from "./dom.ts";
import { petLink } from "./nameInChat.ts";
import type { Item, Quality } from "./frame.ts";

const QUALITIES: readonly Quality[] = ["common", "green", "blue", "purple", "orange"];
/** The colours of the bag of pets, as the original sorts them: the name and the rank. */
const COLOURS = [["Toàn bộ", undefined], ["Cam", 4], ["Tím", 3], ["Lam", 2], ["Lục", 1], ["Trắng", 0]] as const;
/** How wide the tabs of the original are for every letter. */
const LETTER = 9;
export type Colour = number | undefined;
export const ofColour = (pets: readonly Pet[], colour: Colour): readonly Pet[] => (colour === undefined ? pets : pets.filter((pet) => rankOf(pet) === colour));
/** The row of tabs with the colours. */
export function colourTabs(chosen: () => Colour, choose: (colour: Colour) => void, every: string = COLOURS[0][0]): HTMLElement {
  const row = make("div", "tabs colours", ...COLOURS.map(([word, colour]) => {
    const name = colour === undefined ? every : word;
    const head = make("button", "word", name);
    Object.assign(head, { type: "button", role: "tab", ariaSelected: String(colour === chosen()) });
    head.style.width = `${name.length * LETTER}px`;
    head.addEventListener("click", () => {
      choose(colour);
      [...row.children].forEach((one) => { one.ariaSelected = String(one === head); });
    });
    return head;
  }));
  row.role = "tablist";
  return row;
}
const hundredths = (value: number): string => String(Math.round(value * 100) / 100);

/** A pet as it lies in a place. */
export const petItem = (pet: Pet): Item => ({ name: nameOf(pet), picture: portraitOf(String(looksOf(pet).iconCode ?? "")) ?? "", quality: QUALITIES[rankOf(pet)]!, count: 1, link: petLink(pet) });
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
