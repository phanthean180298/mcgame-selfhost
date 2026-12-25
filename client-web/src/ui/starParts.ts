/** Small parts that the windows of the stars and of the fairies share. */
import type { Owned } from "../game/items.ts";
import { make, wordsOf } from "./dom.ts";
import { slot } from "./frame.ts";
import { see } from "./itemView.ts";
import { at } from "./original.ts";

/** A picture that was cut out of the original client. */
export const art = (name: string, kind = "svg"): HTMLImageElement => Object.assign(make("img"), { src: `/art/stars/${name}.${kind}`, alt: "" });

/** A number to choose, with an arrow up and one down. It keeps its value when the window is drawn again. */
export interface CountBox { readonly view: HTMLElement; changed: () => void; value(): number; limit(most: number): void }
export function countBox(first: number): CountBox {
  let most = 1;
  const word = Object.assign(make("input"), { type: "number", min: "1", value: String(first), inputMode: "numeric", ariaLabel: "Số lượng" } as const);
  const value = (): number => Math.min(most, Math.max(1, Math.trunc(Number(word.value)) || 1));
  const set = (next: number): void => { word.value = String(Math.min(most, Math.max(1, next))); box.changed(); };
  const press = (sign: string, step: number, name: string): HTMLButtonElement => {
    const one = Object.assign(make("button", "", sign), { type: "button", ariaLabel: name } as const);
    one.addEventListener("click", () => set(value() + step));
    return one;
  };
  word.addEventListener("input", () => box.changed());
  word.addEventListener("change", () => set(value()));
  const box: CountBox = {
    view: make("div", "count-box", word, press("▲", 1, "Thêm"), press("▼", -1, "Bớt")), changed: () => undefined, value,
    limit(next) { most = Math.max(1, next); word.max = String(most); if (Number(word.value) > most) word.value = String(most); },
  };
  return box;
}
/** A place for something from the bag. The picture comes as soon as the item table is read. */
export function thingSlot(name: string, thing: Owned | undefined, left: number, top: number, press?: () => void): HTMLElement {
  const hold = at(make("div", "thing-slot"), left, top);
  const fill = (one: HTMLButtonElement, words: string): void => { one.ariaLabel = words; one.title = words; hold.replaceChildren(one); };
  fill(slot(undefined, press), thing ? name : `${name}: trống`);
  if (thing) see(thing).then(({ item }) => fill(slot(item, press), item.name)).catch((error: unknown) => console.warn(wordsOf(error)));
  return hold;
}
