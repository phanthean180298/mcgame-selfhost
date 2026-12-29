/** Pictures that lie under the content of a window of the original. `node tools/pack/run.mjs grounds` copies them. */
import { at } from "./original.ts";
import { GROUNDS, groundFile, type Ground } from "../game/grounds.ts";
import type { Spot } from "./exact.ts";
import { make } from "./dom.ts";

export const groundUrl = (name: Ground): string => `/art/icons/${groundFile(GROUNDS[name])}`;
export function ground(name: Ground, [left, top, width, height]: Spot): HTMLElement {
  return at(Object.assign(make("img", "ground"), { src: groundUrl(name), alt: "" }), left, top, width, height);
}
