import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { creditProblems } from "../tools/checkCredits.ts";

const client = resolve(".");
let pack: string;
beforeEach(() => {
  pack = mkdtempSync(join(tmpdir(), "pack-"));
  cpSync(resolve("content/base"), pack, { recursive: true });
});
afterEach(() => rmSync(pack, { recursive: true }));

test("the shipped pack is fully recorded", () => expect(creditProblems(pack, client)).toEqual([]));

test("an asset without a record is caught", () => {
  writeFileSync(join(pack, "art/new.svg"), "<svg/>");
  expect(creditProblems(pack, client)).toEqual([expect.stringContaining("art/new.svg")]);
});

test("the old game's name is caught", () => {
  writeFileSync(join(pack, "text.vi.json"), '{"a":"VUA PHÁP THUẬT"}');
  expect(creditProblems(pack, client)).toEqual([expect.stringContaining("text.vi.json")]);
});
