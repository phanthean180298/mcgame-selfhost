import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { copier } from "../tools/pack/copy.ts";

const [STARFISH, OTHER] = ["icons/creature/starfish.jpg", "icons/creature/other.jpg"];
let folder = "";
const words = (name: string): string => readFileSync(join(folder, name), "utf8");
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "copy-"));
  mkdirSync(join(folder, "icons/creature"), { recursive: true });
  for (const [name, inside] of [["old", "old"], ["sharp", "sharp"], [STARFISH, "redrawn"], [OTHER, "before"]] as const) writeFileSync(join(folder, name), inside);
  writeFileSync(join(folder, "redrawn.json"), JSON.stringify({ files: [STARFISH, "icons/creature/lost.jpg"] }));
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

test("a redrawn picture stays, whichever table asks for the original, sharper or not", () => {
  copier(folder, () => undefined)(STARFISH, join(folder, "old"));
  copier(folder, () => join(folder, "sharp"))(STARFISH, join(folder, "old"));
  expect(words(STARFISH)).toBe("redrawn");
});
test("other pictures are copied, the sharper one first, and so is a redrawn one that is lost", () => {
  copier(folder, () => undefined)(OTHER, join(folder, "old"));
  expect(words(OTHER)).toBe("old");
  copier(folder, (name) => (name === "icons/creature/other" ? join(folder, "sharp") : undefined))(OTHER, join(folder, "old"));
  expect(words(OTHER)).toBe("sharp");
  copier(folder, () => undefined)("icons/creature/lost.jpg", join(folder, "old"));
  expect(words("icons/creature/lost.jpg")).toBe("old");
});
test("no other packer writes copies into the icons", () => {
  const tools = join(import.meta.dirname, "../tools/pack");
  const past = readdirSync(tools).filter((name) => name.endsWith(".ts") && name !== "redrawn.ts" && readFileSync(join(tools, name), "utf8").split("\n").some((line) => line.includes("copyFileSync(") && line.includes("icons")));
  expect(past).toEqual([]);
  expect(readFileSync(join(tools, "power.ts"), "utf8")).toContain("copier(OUT, sharpOf)(`icons/");
  expect(readFileSync(join(tools, "pack.ts"), "utf8")).toContain("const share = copier(OUT, sharpOf);");
});
