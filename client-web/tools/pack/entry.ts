/** Takes the painting behind the sign-in out of the original program and puts it with the other prepared pictures, outside git. Run: node tools/pack/entry.mjs */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Animation } from "../../../client-demo/tools/original/movies.ts";
import { PICTURES } from "../../folders.ts";
import { original } from "./names.ts";

export function packEntry(): number {
  const file = original("resource/ui/login1.swf");
  const data = file && /data:image\/jpeg;base64,([^"]+)/.exec(String(new Animation(file).frame(1) ?? ""))?.[1];
  if (!data) throw new Error("The original sign-in picture was not found.");
  const folder = join(PICTURES, "art/entry");
  mkdirSync(folder, { recursive: true });
  const picture = Buffer.from(data, "base64");
  writeFileSync(join(folder, "sign-in.jpg"), picture);
  return picture.length;
}
