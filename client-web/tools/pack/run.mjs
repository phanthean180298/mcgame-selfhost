/** Starts the packer. Vite reads the TypeScript, so no extra tool is needed. */
import { runnerImport } from "vite";
const { module } = await runnerImport(new URL("./pack.ts", import.meta.url).pathname);
await module.pack(process.argv.slice(2));
