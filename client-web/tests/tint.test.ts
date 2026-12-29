import { expect, test } from "vitest";
import { plainOf, tinted } from "../tools/pack/tint.ts";

test("a template with a colour has an icon of its own", () => {
  expect(tinted("item/00012.png", "120")).toBe("item/00012~115.png");
  expect(tinted("item/00012.png", "-90")).toBe("item/00012~-57.png");
  expect(tinted("item/00012.png", "-180")).toBe("item/00012~-172.png");
});
test("without a colour the icon stays the same", () => {
  for (const code of ["0", "35", "", undefined, "x"]) expect(tinted("item/00012.png", code)).toBe("item/00012.png");
  expect(tinted("", "120")).toBe("");
});
test("the icon behind a tinted one is found again", () => {
  expect(plainOf("item/00012~-40.png")).toBe("item/00012.png");
  expect(plainOf("item/00012.png")).toBe("item/00012.png");
});
