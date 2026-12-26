/** node tools/original/look.mjs EquiptFuncPanel LifeSkillPanel    or    node tools/original/look.mjs --list */
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";
const { module } = await runnerImport(fileURLToPath(new URL("./look.ts", import.meta.url)));
const names = process.argv.slice(2);
if (names.length === 0) console.info("Give the names of the windows, or --list for all of them.");
else await (names[0] === "--list" ? module.list() : module.look(names));
