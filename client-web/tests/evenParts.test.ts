import { expect, test } from "vitest";
import { even } from "../tools/pack/movie.ts";

test("an action that runs on in one direction is as long as in the others", () => {
  expect(even({ "0-7": [0, 12], "1-7": [12, 12], "7-7": [24, 87], "7-3": [111, 10] })).toEqual({ "0-7": [0, 12], "1-7": [12, 12], "7-7": [24, 12], "7-3": [111, 10] });
});
