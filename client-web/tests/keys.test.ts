/** The keys of the original. */
import { expect, test, vi } from "vitest";
import { deedOf, type Pressed } from "../src/ui/keys.ts";

const pressed = (more: Partial<Pressed>): Pressed => ({ code: "KeyM", ctrlKey: false, metaKey: false, altKey: false, repeat: false, writes: false, ...more });
const keys = { KeyM: vi.fn() };

test("a key does its deed", () => { expect(deedOf(pressed({}), keys)).toBe(keys.KeyM); });
test("a key without a deed does nothing", () => { expect(deedOf(pressed({ code: "KeyX" }), keys)).toBeUndefined(); });
test.each([{ writes: true }, { repeat: true }, { ctrlKey: true }, { metaKey: true }, { altKey: true }])("nothing happens with %o", (more) => {
  expect(deedOf(pressed(more), keys)).toBeUndefined();
});
