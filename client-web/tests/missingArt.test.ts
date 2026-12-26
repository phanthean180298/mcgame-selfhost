import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { tellMissingArt } from "../tools/missingArt.ts";

let folder = "";
beforeEach(() => { folder = mkdtempSync(join(tmpdir(), "art-")); vi.spyOn(console, "warn").mockImplementation(() => undefined); });
afterEach(() => { rmSync(folder, { recursive: true }); vi.restoreAllMocks(); });

type Act = Parameters<Parameters<ReturnType<typeof tellMissingArt>>[0]["middlewares"]["use"]>[0];
function ask(act: Act, url: string): string {
  let said = "passed on";
  act({ url }, { statusCode: 200, setHeader: () => undefined, end: (body) => { said = body; } }, () => undefined);
  return said;
}

test("the page names the folder until the pictures are there", () => {
  let act: Act | undefined;
  tellMissingArt(folder)({ middlewares: { use: (one) => { act = one; } } });
  expect(ask(act!, "/")).toContain(`git worktree add "${folder}" art`);
  expect(ask(act!, "/src/main.ts")).toBe("passed on");
  mkdirSync(join(folder, "art/data"), { recursive: true });
  writeFileSync(join(folder, "art/data/worn.json"), "{}");
  expect(ask(act!, "/")).toBe("passed on");
});
