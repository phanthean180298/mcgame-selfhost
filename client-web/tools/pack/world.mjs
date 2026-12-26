/** Puts the two approved pictures of the world map with the other prepared pictures, outside git. Run: node tools/pack/world.mjs */
import { cpSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";
const { module: { PICTURES, SHARP } } = await runnerImport(fileURLToPath(new URL("../../folders.ts", import.meta.url)));
cpSync(join(dirname(SHARP), "ban-do-ui/giao"), join(PICTURES, "art/world"), { recursive: true });
console.log("art/world: pictures of both lands");
