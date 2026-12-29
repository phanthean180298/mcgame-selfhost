/** Small parts that the windows of the stars and of the fairies share. */
import type { Owned } from "../game/items.ts";
import { make, wordsOf } from "./dom.ts";
import { slot } from "./frame.ts";
import { see } from "./itemView.ts";
import { at } from "./original.ts";

/** A picture that was cut out of the original client. */
export const art = (name: string, kind = "svg"): HTMLImageElement => Object.assign(make("img"), { src: `/art/stars/${name}.${kind}`, alt: "" });

/** A place for something from the bag. The picture comes as soon as the item table is read. */
export function thingSlot(name: string, thing: Owned | undefined, left: number, top: number, press?: () => void): HTMLElement {
  const hold = at(make("div", "thing-slot"), left, top);
  const fill = (one: HTMLButtonElement, words: string): void => { one.ariaLabel = words; one.title = words; hold.replaceChildren(one); };
  fill(slot(undefined, press), thing ? name : `${name}: trống`);
  if (thing) see(thing).then(({ item }) => fill(slot(item, press), item.name)).catch((error: unknown) => console.warn(wordsOf(error)));
  return hold;
}
