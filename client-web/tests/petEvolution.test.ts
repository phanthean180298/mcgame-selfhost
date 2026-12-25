import { expect, test } from "vitest";
import { evolutionOf, evolved, evolvingPets, type EvolutionData } from "../src/game/petEvolution.ts";
import type { Pet } from "../src/game/pets.ts";

const [WOLF, GREAT, ENTRY] = [100, 200, 7];
const data: EvolutionData = { pets: { [WOLF]: { entry: ENTRY, to: GREAT, looks: { id: String(GREAT), name: "Sói Thần", resCode: "9" }, talents: [[10, 20]] } }, pictures: [] };
const pet = (id: number, more: Pet = {}): Pet => ({ id, tid: WOLF, growRate: 1, creatureData: { id: WOLF, name: "Sói", classId: 3 }, ...more });
const all = (...pets: readonly Pet[]): ReadonlyMap<number, Pet> => new Map(pets.map((one) => [Number(one.id), one]));
const open = { [ENTRY]: { actived: true, activedNum: 5 } };

test("only pets with an open entry that have not evolved yet are offered, the strongest first", () => {
  const pets = all(pet(1), pet(2, { growRate: 2 }), pet(3, { envoInfo: { envo: 1 } }), pet(4, { tid: 5, creatureData: { id: 5 } }));
  expect(evolvingPets(pets, open, data).map(({ id }) => id)).toEqual([2, 1]);
  expect(evolvingPets(pets, { [ENTRY]: { actived: false, activedNum: 4 } }, data)).toEqual([]);
  expect(evolvingPets(pets, {}, data)).toEqual([]);
});
test("an evolved pet wears the looks of its new kind and keeps what the looks do not tell", () => {
  const one = pet(1);
  const news = evolved(one, { pid: 1, tid: GREAT, envo: { envo: 1, round: 0, stage: 0 } }, evolutionOf(one, data)!);
  expect(news).toEqual({ tid: GREAT, envoInfo: { envo: 1, round: 0, stage: 0 }, creatureData: { id: String(GREAT), name: "Sói Thần", resCode: "9", classId: 3 } });
});
