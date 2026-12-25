import { runnerImport } from "vite";
const { module } = await runnerImport(new URL("./entry.ts", import.meta.url).pathname);
console.log("art/entry/sign-in.jpg", module.packEntry(), "bytes");
console.log("art/entry/people:", module.packPeople(), "pictures");
console.log("art/faces.webp:", module.packFaces(), "picture");
