import { expect, test } from "vitest";
import { isDrawn } from "../src/world/actor.ts";

test("an action without any picture is not drawn, one with a gap is", () => {
  const picture = [0, 1, 0, 0, 1, 0, 0, 1] as const;
  const frames = [[], [], [picture], []];
  expect(isDrawn({ frames }, [0, 2])).toBe(false);
  expect(isDrawn({ frames }, [1, 3])).toBe(true);
});
