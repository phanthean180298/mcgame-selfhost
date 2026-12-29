/** One thing on sale as the shops of the original show it: its picture, its name and its price. */
import "./shopPlate.css";
import type { Owned } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { PURSES, purseOf, type Good, type Shops } from "../game/shop.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { line } from "./exact.ts";
import { hint } from "./hover.ts";
import type { Seen } from "./itemView.ts";
import { at } from "./original.ts";

const TWICE = 400;
/** A thing on sale looks like an owned one that lies nowhere. */
export const sampleOf = ([, equipment, template, , , color, bonuses, prefix = 0]: Good): Owned => ({ id: 0, equipment: equipment === 1, template, place: 0, count: 1, color, stars: 0, prefix, bound: false, bonuses });
export const uniqueOf = (goods: readonly Good[]): readonly Good[] => [...new Map(goods.map((good) => [good[0], good])).values()];
export function priceOf(pay: Session["pay"], currencies: Shops["currencies"], kind: number, each: number, onlyFree: boolean): HTMLElement {
  const [key, name] = purseOf(kind, onlyFree, pay, currencies);
  const words = number.format(each);
  return make("span", "price", ...(key in PURSES ? [Object.assign(make("i", `coin ${key}`), { title: name }), words] : [`${words} ${name}`]));
}
/** `width` is 120 in the shops and 112 in the bags at the side. */
export function plateOf({ item }: Seen, prices: readonly HTMLElement[], pressed: () => void, width = 120): HTMLButtonElement {
  const picture = at(make("span", "slot"), 4, 4);
  picture.dataset.quality = item.rim ?? item.quality;
  if (item.picture) picture.append(Object.assign(make("img"), { src: item.picture, alt: "" }));
  const name = line(item.name, [36, 2, width - 37, 18]);
  name.dataset.quality = item.quality;
  const plate = make("button", "plate good", picture, name, at(make("span", "prices", ...prices), 37, 21, width - 38, 16));
  plate.type = "button";
  plate.ariaPressed = "false";
  if (item.tip) hint(plate, item.tip);
  plate.addEventListener("click", pressed);
  return plate;
}
/** Tells whether a press is the second of two quick ones on the same thing. */
export function twice(): (id: number) => boolean {
  let last = { id: 0, at: 0 };
  return (id) => {
    const now = performance.now();
    const isSecond = last.id === id && now - last.at < TWICE;
    last = { id, at: isSecond ? 0 : now };
    return isSecond;
  };
}
