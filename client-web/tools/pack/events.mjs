import { runnerImport } from "vite";
const { module } = await runnerImport(new URL("./events.ts", import.meta.url).pathname);
console.log("art/events:", module.packEvents(), "pictures");
