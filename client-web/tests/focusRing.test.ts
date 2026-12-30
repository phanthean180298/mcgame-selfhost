/** Phan, 30 Dec: a thick yellow ring stood round the field of the second password. Fields to write in have none, as in the original. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const UI = fileURLToPath(new URL("../src/ui/", import.meta.url));
const read = (file: string): string => readFileSync(UI + file, "utf8");

test("the ring of the keyboard is taken off every field to write in, after the rule that draws it", () => {
  const style = read("style.css");
  const drawn = style.indexOf("\n:focus-visible { outline: 3px");
  const taken = style.search(/input:not\(\[type="checkbox"\], \[type="radio"\], \[type="range"\]\), textarea\):focus-visible \{ outline: 0; \}/);
  expect(drawn).toBeGreaterThan(-1);
  expect(taken).toBeGreaterThan(drawn);
});
test("the button a question chooses by itself has no ring until Tab moves on", () => {
  expect(read("question.ts")).toMatch(/first\.focus\(\{[^}]*focusVisible: false/);
});
