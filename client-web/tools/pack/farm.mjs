import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";
const { module } = await runnerImport(fileURLToPath(new URL("./farm.ts", import.meta.url)));
console.log("art/farm:", module.packFarm(), "minerals");
