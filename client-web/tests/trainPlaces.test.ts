import { describe, expect, it } from "vitest";
import type { Pet } from "../src/game/pets.ts";
import { takerOf, type PetTaker } from "../src/game/trainPlaces.ts";

const pet = (id: number): Pet => ({ id }) as unknown as Pet;
const place = (isFull: boolean, ...ids: readonly number[]): PetTaker => ({ isFull, pets: () => ids.map(pet), none: "", put: () => undefined });

describe("a pet pressed in the bag beside the training window", () => {
  it("goes to the first empty place that takes it", () => {
    const places = [place(true, 1, 2), place(false, 3), place(false, 2)];
    expect(takerOf(places, pet(2))).toBe(places[2]);
  });
  it("changes the pet of a page with one place", () => {
    const only = place(true, 1, 2);
    expect(takerOf([only], pet(2))).toBe(only);
  });
  it("never throws out the main pet of a page with several places", () => {
    expect(takerOf([place(true, 1, 2), place(true, 3)], pet(2))).toBeUndefined();
  });
  it("is refused when no place takes it", () => {
    expect(takerOf([place(false, 1)], pet(9))).toBeUndefined();
  });
});
