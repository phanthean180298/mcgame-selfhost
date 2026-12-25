/** Run: node tools/pack/power.mjs */
import { runnerImport } from "vite";
const { module } = await runnerImport(new URL("./power.ts", import.meta.url).pathname);
module.packPower();
