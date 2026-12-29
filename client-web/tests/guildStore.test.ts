import { describe, expect, it } from "vitest";
import { materialsIn, STORE_CHANGES, storePlaces } from "../src/game/guildStore.ts";
import { thingsOf, type Things } from "../src/game/items.ts";

const slot = (id: number, sid: number, tid: number, stackNum: number): Record<string, number> => ({ id, sid, type: 28, itemId: sid, tid, stackNum });
const store: Things = thingsOf([slot(1, 501, 2026, 90), slot(2, 502, 2026, 20), slot(3, 531, 2039, 7)]);
const after = (call: string, ...parts: readonly unknown[]): readonly (readonly [number, number, number])[] => [...STORE_CHANGES[call]!(store, ...(parts as never[])).values()].map(({ id, place, count }) => [id, place, count] as const);

describe("the store of a guild", () => {
  it("has thirty places on a page", () => {
    expect([storePlaces(0)[0], storePlaces(0).at(-1), storePlaces(3).at(-1)]).toEqual([501, 530, 620]);
  });
  it("counts the three materials", () => { expect(materialsIn(store)).toEqual([110, 0, 7]); });
  it("follows the news of the server", () => {
    expect(after("onMoveGuildItem", { sSid: 501, tSid: 510, sId: 1 })[0]).toEqual([1, 510, 90]);
    expect(after("onStackGuildItemInto", { sSid: 502, tSid: 501, sId: 2, tId: 1, tStackNum: 110 })).toEqual([[1, 501, 110], [3, 531, 7]]);
    expect(after("onStackGuildItem", { sId: 2, sStackNum: 11, tId: 1, tStackNum: 99 }).slice(0, 2)).toEqual([[1, 501, 99], [2, 502, 11]]);
    expect(after("onDelGuildSlot", 3, 531)).toHaveLength(2);
    expect(after("onUpGuildSlotStackNum", { id: 3, sid: 531, value: 2 }).at(-1)).toEqual([3, 531, 2]);
    expect(after("onAddGuildSlot", slot(4, 503, 2027, 1))).toHaveLength(4);
  });
});
