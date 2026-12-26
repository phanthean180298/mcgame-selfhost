import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";
const { module } = await runnerImport(fileURLToPath(new URL("./answers.ts", import.meta.url)));
console.log("art/data/answers:", module.packAnswers(), "questions");
