/** Puts the large pictures of the classes and the faces of the chat with the other prepared pictures, outside git. Run: node tools/pack/entry.mjs */
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PICTURES } from "../../folders.ts";
import { original } from "./names.ts";
import { sharpOf } from "./sharp.ts";

/** The sharpened ones when they are there, otherwise the originals. The browser looks at the content, not at the ending. */
export function packPeople(): number {
  const folder = join(PICTURES, "art/entry/people");
  mkdirSync(folder, { recursive: true });
  const names = ["MALE", "FEMALE"].flatMap((sex) => [1, 2, 3, 4, 5, 6].map((number) => `PC_${sex}_20000${number}`));
  for (const name of names) {
    const [sharp, target] = [sharpOf(`entry/people/${name}`), join(folder, `${name}.webp`)];
    if (sharp) { copyFileSync(sharp, target); continue; }
    const picture = original(`icon/creature/${name}.png`);
    if (!picture) throw new Error(`${name} was not found.`);
    writeFileSync(target, picture);
  }
  return names.length;
}
/** The faces of the chat, made sharper beforehand. */
export function packFaces(): number {
  const from = sharpOf("faces");
  if (!from) throw new Error("The faces were not found among the sharpened pictures.");
  copyFileSync(from, join(PICTURES, "art/faces.webp"));
  return 1;
}
