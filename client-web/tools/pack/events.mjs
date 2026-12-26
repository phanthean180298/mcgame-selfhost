import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";
const { module } = await runnerImport(fileURLToPath(new URL("./events.ts", import.meta.url)));
console.log("art/events:", module.packEvents(), "pictures");
