import { describe, expect, it } from "vitest";
import type { Pet } from "../src/game/pets.ts";
import { petsOn, takerOf, type PetTaker } from "../src/game/trainPlaces.ts";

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

describe("the pets in the bag beside the training window", () => {
  const one = (id: number, tid: number, growRate: number, classIds = "2"): Pet => ({ id, tid, growRate, creatureData: { classId: 2, classIds } });
  const all = [one(1, 5, 1.2), one(2, 9, 1.4), one(3, 9, 2.1), one(4, 7, 1.1, "10")];
  it("stand by kind, the best first", () => {
    expect(petsOn("Dung Hợp", all).map(({ id }) => id)).toEqual([3, 2, 4, 1]);
  });
  it("are only divine ones where points are taken back", () => {
    expect(petsOn("Tẩy Điểm", all).map(({ id }) => id)).toEqual([4]);
  });
});
