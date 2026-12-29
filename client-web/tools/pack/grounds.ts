/** Copies the pictures that lie under the content of the windows. */
import { GROUNDS, MORE_GROUNDS, groundCode, groundFile } from "../../src/game/grounds.ts";
import { picture, type Share } from "./eventParts.ts";

export function packGrounds(share: Share): void {
  for (const number of [...Object.values(GROUNDS), ...MORE_GROUNDS]) {
    const path = picture(groundCode(number), share);
    if (path !== groundFile(number)) throw new Error(`${number} lies at ${path}`);
  }
}
