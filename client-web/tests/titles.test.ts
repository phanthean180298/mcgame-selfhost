import { expect, test } from "vitest";
import { idsOf, lineOf, wornOf } from "../src/game/titles.ts";

test("reads the lists of the server, which begin and end differently", () => {
  expect(idsOf("|1|31|")).toEqual([1, 31]);
  expect(idsOf("211|450|")).toEqual([211, 450]);
  expect(idsOf("")).toEqual([]);
});
test("knows what somebody wears, and words of their own", () => {
  expect(wornOf({ t: "0", actT: -1 })).toBeUndefined();
  expect(wornOf({ t: "1", actT: 211, actTN: "Cung Sư Tử rất Thần bí" })).toEqual({ lasting: 1, timed: 211, own: "Cung Sư Tử rất Thần bí" });
  const title = { name: "Danh Hiệu Tinh Cung", words: "", state: 0, kind: 2, color: "#fff", before: "『", after: "』" };
  expect(lineOf(title, "Cung Sư Tử")).toBe("『Cung Sư Tử』");
  expect(lineOf(title)).toBe("『Danh Hiệu Tinh Cung』");
});
