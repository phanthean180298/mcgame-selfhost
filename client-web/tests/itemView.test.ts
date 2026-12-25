import { describe, expect, it } from "vitest";
import type { Owned } from "../src/game/items.ts";
import type { ItemRow } from "../src/ui/data.ts";
import { prefixOf } from "../src/ui/itemView.ts";

const rowOf = (color: number, type: number): ItemRow => ["Kiếm Sắt", "", "", 1, color, [], 0, type];
const gear = (equipment = true): Owned => ({ id: 1, equipment, template: 1, place: 0, count: 1, color: 4, stars: 0, prefix: 5, bound: false, bonuses: [] });

describe("prefix of equipment", () => {
  it.each([
    ["a weapon", gear(), rowOf(-1, 100), "Trác Việt "],
    ["wings", gear(), rowOf(-1, 1300), "Trác Việt "],
    ["fashion with its own colour", gear(), rowOf(3, 1100), ""],
    ["a second artifact", gear(), rowOf(2, 801), ""],
    ["a main artifact", gear(), rowOf(-1, 800), ""],
    ["an item", gear(false), rowOf(-1, 500), ""],
  ])("%s", (_, thing, row, words) => expect(prefixOf(thing, row)).toBe(words));
});
