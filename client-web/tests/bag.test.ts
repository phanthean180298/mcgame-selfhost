import { expect, test } from "vitest";
import { choicesOf, forPet, freePlace, hasMore, hindrance, isBox, pagesOf, useOf } from "../src/game/bag.ts";
import type { Owned } from "../src/game/items.ts";

const owned = (news: Partial<Owned>): Owned => ({ id: 1, equipment: false, template: 800, place: 2101, count: 1, color: 0, stars: 0, prefix: 0, bound: false, bonuses: [], ...news });
const all = (...list: readonly Owned[]) => new Map(list.map((one) => [one.id, one]));

test("the bag has twenty pages opened one by one, then quest and pet things", () => {
  const pages = pagesOf({ bagSlotNum: 2 });
  expect(pages.map(({ open }) => open)).toEqual([true, true, ...Array<boolean>(18).fill(false), true, true]);
  expect(pages.map(({ places }) => places[0])).toEqual([2101, 2131, 2161, 2191, 2221, 2251, 2281, ...Array.from({ length: 13 }, (_, index) => 3001 + index * 30), 2311, 2341]);
  expect(pages[19]!.places.at(-1)).toBe(3390);
  expect(pages.at(-1)!.places.at(-1)).toBe(2370);
  expect(pagesOf({})[0]!.open).toBe(true);
});
test("a split goes to the same page first and never to a closed page", () => {
  const pages = pagesOf({ bagSlotNum: 2 });
  expect(freePlace(all(owned({ place: 2131 })), pages, 2131)).toBe(2132);
  const full = all(...Array.from({ length: 60 }, (_, index) => owned({ id: index, place: 2101 + index })));
  expect(freePlace(full, pages, 2101)).toBeUndefined();
});
test("a thing is used the way the original does", () => {
  expect(useOf(owned({}), 4, 0)).toBeUndefined();
  expect(useOf(owned({}), 2, 0)).toBeUndefined();
  expect(useOf(owned({}), 1, 0)).toBe("one");
  expect(useOf(owned({ count: 5 }), 1, 0)).toBe("one");
  expect(useOf(owned({ count: 5, template: 5697 }), 1, 0)).toBe("many");
  expect(useOf(owned({ count: 5, template: 4276 }), 1, 0)).toBe("many");
  expect(useOf(owned({ count: 1, template: 5697 }), 1, 0)).toBe("one");
  expect(useOf(owned({ template: 995 }), 1, 0)).toBe("ask");
  expect(useOf(owned({ template: 1475 }), 1, 0)).toBe("ask");
  expect(useOf(owned({ template: 1036 }), 1, 0)).toBe("special");
  expect(useOf(owned({ template: 122 }), 1, 0)).toBe("missing");
  expect(useOf(owned({}), 1, 520)).toBe("target");
  expect(useOf(owned({ equipment: true }), 1, 0)).toBe("wear");
  expect([1, 2, 3, 4].map(forPet)).toEqual([false, true, true, false]);
});
test("level and class are checked before the server is asked", () => {
  expect(hindrance({ level: 10, classId: 2 }, 11, [2])).toBe("Cấp độ bạn chưa đủ!");
  expect(hindrance({ level: 10, classId: 2 }, 10, [1, 3])).toBe("Nghề nghiệp bạn không phù hợp!");
  expect(hindrance({ level: 10, classId: 2 }, 10, [2])).toBeUndefined();
  expect(hindrance({ level: 10, classId: 2 }, 10, [])).toBeUndefined();
});
test("a choice keeps its number when others are gone", () => {
  expect(choicesOf({ packGetNum: 2, packItemList: { 1: { ti: 29, ii: 800, n: 3, q: 15 }, 4: { ti: 19, ii: 7, n: 1 } } }, 2105)).toEqual({
    bag: 2105, picks: 2, list: [{ at: 1, equipment: false, pet: false, template: 800, count: 3, quality: 15 }, { at: 4, equipment: true, pet: false, template: 7, count: 1, quality: 0 }],
  });
});
test("boxes of one kind count together over all piles of the bag, but not with another lock or in the bank", () => {
  const box = owned({ template: 2959 });
  expect(hasMore(all(box), box)).toBe(false);
  expect(hasMore(all(box, owned({ id: 2, template: 2959, bound: true })), box)).toBe(false);
  expect(hasMore(all(box, owned({ id: 2, template: 2959, place: 1 })), box)).toBe(false);
  expect(hasMore(all(box, owned({ id: 2, template: 2959, place: 2102 })), box)).toBe(true);
  const pile = owned({ template: 2959, count: 2 });
  expect(hasMore(all(pile), pile)).toBe(true);
  expect([isBox(box, 550), isBox(box, 500), isBox(owned({ equipment: true }), 550)]).toEqual([true, false, false]);
});
