/** Starts the packer. Vite reads the TypeScript, so no extra tool is needed. */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";
const here = (name) => fileURLToPath(new URL(name, import.meta.url));
const { module } = await runnerImport(here("./pack.ts"));
const args = process.argv.slice(2);
await module.pack(args);
/** Any run may have written over approved redrawn pictures, so they are laid on top again. After `redrawn off` the list is gone and nothing happens. */
const { module: folders } = await runnerImport(here("../../folders.ts"));
if (args[0] !== "redrawn" && existsSync(join(folders.PICTURES, "art/redrawn.json"))) await module.pack(["redrawn"]);
/** Nothing in Chinese may reach the player, so the run fails when a packed text still has some. */
const { module: letters } = await runnerImport(here("./letters.ts"));
const foreign = letters.foreignIn(join(folders.PICTURES, "art"));
if (foreign.length) {
  console.error(`${foreign.length} packed texts are not in Vietnamese:\n${foreign.slice(0, 20).join("\n")}`);
  process.exitCode = 1;
}
