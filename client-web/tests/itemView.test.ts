import { describe, expect, it, vi } from "vitest";
import type { Owned } from "../src/game/items.ts";
import type { ItemRow } from "../src/ui/data.ts";
import { prefixOf, see } from "../src/ui/itemView.ts";
import * as data from "../src/ui/data.ts";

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

describe("the number after a name", () => {
  const sublimed = { ...gear(), stars: 10, extras: { sublime: { level: 50, element: 1 } } };
  it.each([
    ["ten stars alone add nothing", { ...gear(), stars: 10 }, rowOf(-1, 100), "Trác Việt Kiếm Sắt"],
    ["the level of sublimation", sublimed, rowOf(-1, 100), "Trác Việt Kiếm Sắt+50"],
    ["a template with its own colour", sublimed, rowOf(3, 100), "Kiếm Sắt"],
  ])("%s", async (_, thing, row, name) => {
    vi.spyOn(data, "itemRow").mockResolvedValue(row);
    expect((await see(thing)).item.name).toBe(name);
  });
});
