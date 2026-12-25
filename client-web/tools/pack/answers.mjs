import { runnerImport } from "vite";
const { module } = await runnerImport(new URL("./answers.ts", import.meta.url).pathname);
console.log("art/data/answers:", module.packAnswers(), "questions");
