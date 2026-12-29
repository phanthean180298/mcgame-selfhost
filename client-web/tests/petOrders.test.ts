import { expect, test } from "vitest";
import { aimed, aimOf, BLOW, GUARD, isEmpty, listFor, MOST_ORDERS, NO_ORDERS, ordersOf, pressed, usableSkills } from "../src/game/petOrders.ts";
import type { Pet } from "../src/game/pets.ts";

const SPELL = 5345;
test("reads the saved orders with their holes and aims", () => {
  const orders = ordersOf([{ action: -50, id: SPELL, level: 1, t: 3 }, null, { action: -10, t: 1 }, { action: -20 }, { action: -50, id: 1215, t: 52 }]);
  expect(orders.rounds).toEqual([SPELL, undefined, BLOW, GUARD, 1215]);
  expect([aimOf(orders, SPELL), aimOf(orders, 1215), aimOf(orders, 1)]).toEqual([3, 52, 1]);
});
test("reads a numbered object as a list and drops aims nobody knows", () => {
  const orders = ordersOf({ 1: { action: -50, id: SPELL, t: 99 } });
  expect([orders.rounds, aimOf(orders, SPELL)]).toEqual([[undefined, SPELL], 1]);
  expect([isEmpty(ordersOf(undefined)), isEmpty(orders)]).toEqual([true, false]);
});
test("sends what it read", () => {
  const sent = [{ action: -50, level: 1, id: SPELL, t: 50 }, null, { action: -50, level: 1, id: BLOW, t: 2 }];
  expect(listFor(ordersOf(sent))).toEqual(sent);
});
test("fills an empty round and empties a filled one", () => {
  const filled = pressed(NO_ORDERS, 2, SPELL);
  expect(filled.rounds).toEqual([undefined, undefined, SPELL]);
  expect(pressed(filled, 2, BLOW).rounds).toEqual([undefined, undefined, undefined]);
  expect(pressed(filled, MOST_ORDERS, BLOW)).toBe(filled);
  expect(NO_ORDERS.rounds).toEqual([]);
});
test("a skill aims the same in every round", () => {
  const orders = aimed(pressed(pressed(NO_ORDERS, 0, SPELL), 1, SPELL), SPELL, 4);
  expect(listFor(orders)).toEqual([{ action: -50, level: 1, id: SPELL, t: 4 }, { action: -50, level: 1, id: SPELL, t: 4 }]);
});
test("offers the plain blow, the guard and the active skills", () => {
  const pet = { id: 7, skill1: SPELL, skill2: 20, skill3: 0, skill4: -1 } as unknown as Pet;
  expect(usableSkills(pet, (id) => (id === SPELL ? 1 : 2))).toEqual([BLOW, GUARD, SPELL]);
});
