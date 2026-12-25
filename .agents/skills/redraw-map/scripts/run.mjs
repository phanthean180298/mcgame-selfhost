/** Starts the tools: node .agents/skills/redraw-map/scripts/run.mjs <map> <step> [...]. Vite of client-web reads the TypeScript, so nothing is installed. */
import { pathToFileURL } from "node:url";
const root = new URL("../../../../client-web/", import.meta.url);
const { createServer, runnerImport } = await import(pathToFileURL(`${root.pathname}node_modules/vite/dist/node/index.js`).href);
const { module } = await runnerImport(new URL("./steps.ts", import.meta.url).pathname, { root: root.pathname, configFile: false, logLevel: "error" });
await module.run(process.argv.slice(2), createServer);
process.exit(process.exitCode ?? 0);
