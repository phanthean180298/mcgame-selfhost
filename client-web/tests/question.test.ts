import { expect, test, vi } from "vitest";

vi.stubGlobal("addEventListener", () => undefined);
const { answerOf } = await import("../src/ui/question.ts");

const pressed = { repeat: false, isInside: true, isButton: false, writes: false };
test("Enter says yes, wherever the focus went", () => {
  expect(answerOf(pressed)).toBe("yes");
  expect(answerOf({ ...pressed, isInside: false })).toBe("yes");
  expect(answerOf({ ...pressed, isInside: false, isButton: true })).toBe("yes");
});
test("a button or a field of the question answers by itself, and the chat keeps its Enter", () => {
  expect(answerOf({ ...pressed, isButton: true })).toBe("own");
  expect(answerOf({ ...pressed, writes: true })).toBe("own");
  expect(answerOf({ ...pressed, isInside: false, writes: true })).toBe("own");
});
test("a key that is held down agrees to nothing", () => {
  expect(answerOf({ ...pressed, repeat: true, isButton: true })).toBe("nothing");
});
