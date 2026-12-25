import { expect, test } from "vitest";
import { bodyOf, classOf, faceOf, nameProblem, refusalIn, refusalOf } from "../src/game/classes.ts";

test("the pictures follow the numbers in the class table, which differ from the class number", () => {
  const shooter = classOf(4)!;
  expect(faceOf(shooter, true)).toBe("/art/icons/creature/PC_FEMALE_000005.jpg");
  expect(bodyOf(shooter, false)).toBe("/art/entry/people/PC_MALE_200005.webp");
  expect(bodyOf(classOf(5)!, true)).toBe("/art/entry/people/PC_FEMALE_200004.webp");
  expect(classOf(7)).toBeUndefined();
});
test("a name is 1 to 12 characters without special signs", () => {
  expect(nameProblem("Tiểu Long 9")).toBeUndefined();
  expect(nameProblem("Lê_Lợi")).toBeUndefined();
  expect(nameProblem("")).toContain("nhập tên");
  expect(nameProblem("1234567890123")).toContain("12");
  for (const bad of ["a-b", "a'b", "a<b", "a]b", "a\nb"]) expect(nameProblem(bad)).toContain("ký tự");
});
test("a refusal is told in the words of the player", () => {
  expect(refusalOf("Already exists")).toBe("Tên này đã có người dùng.");
  expect(refusalOf("Character limit reached")).toContain("đủ số nhân vật");
  expect(refusalOf("Invalid input")).toContain("tên khác");
  expect(refusalOf("Mất kết nối với máy chủ.")).toBe("Mất kết nối với máy chủ.");
});
test("a refusal inside an answer is found, a made character is not one", () => {
  expect(refusalIn({ Success: false, Data: null, Error: { Code: 409, Message: "Already exists" } })).toBe("Already exists");
  expect(refusalIn({ id: 7, name: "Lam" })).toBeUndefined();
  expect(refusalIn(null)).toBeUndefined();
});
