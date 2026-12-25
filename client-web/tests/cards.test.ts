import { describe, expect, it } from "vitest";
import { cardsOf, kindOf, playPrice, valueOf } from "../src/game/cards.ts";

describe("crystal cards", () => {
  it("knows every kind of hand", () => {
    const hands = [[2, 2, 2, 2, 2], [5, 2, 4, 3, 1], [1, 1, 1, 1, 6], [3, 3, 3, 2, 2], [1, 2, 3, 4, 4], [5, 5, 5, 1, 2], [1, 1, 2, 2, 6], [1, 1, 3, 4, 6]];
    expect(hands.map(kindOf)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect([kindOf([1, 2, 3, 4, 6]), kindOf([1, 2, 3, 5, 6])]).toEqual([4, 8]);
  });
  it("pays more with the level", () => expect([valueOf(0, 60), valueOf(8, 80), valueOf(0, 120)]).toEqual([72000, 375, 126000]));
  it("keeps the cards that were not swapped", () => expect(cardsOf({ flag: false, max: 5, now: 1, changeTime: 1, s2: 6 }, [1, 2, 3, 4, 5])).toEqual({ most: 5, used: 1, hand: [1, 6, 3, 4, 5], swapPrice: 5 }));
  it("asks more for each play up to a limit", () => expect([5, 6, 9, 12].map((most) => playPrice({ most, used: 0, hand: [], swapPrice: 0 }))).toEqual([20, 25, 40, 40]));
});
