import { runnerImport } from "vite";
const { module } = await runnerImport(new URL("./farm.ts", import.meta.url).pathname);
console.log("art/farm:", module.packFarm(), "minerals");
