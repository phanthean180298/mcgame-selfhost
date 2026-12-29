import { describe, expect, it } from "vitest";
import { bodyElement } from "../src/game/element.ts";

describe("the element of a character", () => {
  it.each([[0, "Yếu"], [3, "Yếu"], [4, "Vừa"], [8, "Vừa"], [9, "Mạnh"], [12, "Mạnh"]])("tells how strong %i pieces are", (en, words) => {
    expect(bodyElement({ ee: "6", en, ef: false }).words).toMatch(new RegExp(`^Thuộc tính: Hỏa\\n[^]*\\nĐộ mạnh: ${words}$`));
  });
  it("is MAX once every soul is awake", () => expect(bodyElement({ ee: 5, en: 12, ef: true })).toMatchObject({ element: 5, pieces: 12, full: true, words: expect.stringMatching(/MAX$/) as string }));
  it("shows no element for a number that does not exist", () => expect(bodyElement({ ee: "9", en: 20 })).toMatchObject({ element: 0, pieces: 12, full: false }));
});
