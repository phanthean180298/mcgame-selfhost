import { expect, test } from "vitest";
import { ownRules } from "../tools/pack/gameRules.ts";

test("the rules of the dungeons no longer ask to finish one first, and the other rules stay", () => {
  const words = ownRules("Hướng dẫn:\n1.Sau khi hoàn thành phụ bản có thể tiến hành càn quét.\n2.Miễn phí.");
  expect(words).not.toContain("Sau khi hoàn thành phụ bản có thể");
  expect(words).toContain("tối đa 3 lần");
  expect(words.split("\n")).toHaveLength(3);
  expect(() => ownRules("khác")).toThrow();
});
