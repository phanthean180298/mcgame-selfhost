/** Run: node tools/pack/power.mjs */
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";
const { module } = await runnerImport(fileURLToPath(new URL("./power.ts", import.meta.url)));
module.packPower();
