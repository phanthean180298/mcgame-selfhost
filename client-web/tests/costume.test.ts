import { expect, test } from "vitest";
import { dyeOn, someone } from "../src/game/session.ts";

const player = { classId: 4, gender: "0", colorCode: "90", resCode: "2050070000005" };
test("a costume stands before the figure of the class and is not dyed", () => {
  expect(someone({ ...player, dressResCode: 2060100001144 }, "5")).toMatchObject({ look: "2060100001144", hue: 0, dye: 90, own: "2050070000005" });
});
test("without a costume the figure of the class is dyed, a changed figure is not", () => {
  expect(someone({ ...player, dressResCode: -2 }, "5")).toMatchObject({ look: "2050070000005", hue: 90 });
  expect(someone({ ...player, resCode: "2060100100049", dressResCode: "0" }, "5")).toMatchObject({ look: "2060100100049", hue: 0, own: "2050070000005" });
  expect(dyeOn("2050080000001", 90)).toBe(90);
});
test("a pet keeps the colour the server tells", () => {
  const pet = someone({ resCode: "2060100100001", colorCode: 116 }, "pet5");
  expect(pet).toMatchObject({ look: "2060100100001", hue: 116 });
  expect(pet.own).toBeUndefined();
});
