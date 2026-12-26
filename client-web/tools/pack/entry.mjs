import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";
const { module } = await runnerImport(fileURLToPath(new URL("./entry.ts", import.meta.url)));
console.log("art/entry/people:", module.packPeople(), "pictures");
console.log("art/faces.webp:", module.packFaces(), "picture");
