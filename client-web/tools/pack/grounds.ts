/** Copies the pictures that lie under the content of the windows. */
import { GROUNDS, groundCode, groundFile } from "../../src/game/grounds.ts";
import { picture, type Share } from "./eventParts.ts";

export function packGrounds(share: Share): void {
  for (const [name, number] of Object.entries(GROUNDS)) {
    const path = picture(groundCode(number), share);
    if (path !== groundFile(number)) throw new Error(`${name} lies at ${path}`);
  }
}
