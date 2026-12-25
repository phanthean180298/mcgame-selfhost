/** The bag of the original that folds out at the right of the workshop: gear above, materials below. A pressed thing goes to the first place that takes it. */
import { bagOf, canMix, inBag, isGem } from "../game/workshop.ts";
import type { Owned } from "../game/items.ts";
import type { Bench } from "./bench.ts";
import { make } from "./dom.ts";
import { slot } from "./frame.ts";
import { see } from "./itemView.ts";
import { at, pager } from "./original.ts";

/** What the two boxes show beside a page. The pages for materials and gems have no lower box in the original, only the shop. */
export interface Shelf { readonly name: string; readonly upper: (thing: Owned, bench: Bench) => boolean; readonly lower: boolean }
export const SHELVES: Readonly<Record<"gear" | "material" | "gem" | "magic" | "pet" | "wing", Shelf>> = {
  gear: { name: "Trang bị", upper: ({ equipment, template }, { craft }) => equipment && craft.gear[template] !== undefined, lower: true },
  material: { name: "Ng.liệu", upper: (thing) => !thing.equipment && canMix(thing), lower: false },
  gem: { name: "Bảo thạch", upper: (thing, { craft }) => !thing.equipment && isGem(thing, craft), lower: false },
  magic: { name: "Thần khí", upper: ({ equipment, template }, { craft }) => equipment && craft.magic[template] !== undefined, lower: true },
  pet: { name: "Trang Bị Pet", upper: ({ equipment, template }, { craft }) => equipment && craft.pet[template] !== undefined, lower: true },
  wing: { name: "Trang bị", upper: ({ equipment, template }, { craft }) => equipment && craft.wings[template] !== undefined, lower: true },
};
export const [BAG_LEFT, WITH_BAG] = [498, 750];
const PER_PAGE = 18;

export function sideBag(bench: Bench, openShop: () => void, height: number): { readonly view: HTMLElement; draw(shelf: Shelf): void } {
  let page = 0;
  let shelf = SHELVES.gear;
  let turn = 0;
  const head = (words: string, press: () => void): HTMLButtonElement => {
    const one = make("button", "", words);
    one.type = "button";
    one.addEventListener("click", press);
    return one;
  };
  const row = (...heads: readonly HTMLElement[]): HTMLElement => make("div", "tabs", ...heads);
  const [name, goods] = [head("", () => { page = 0; fill(); }), head("Túi đồ", () => fill())];
  for (const one of [name, goods]) { one.ariaSelected = "true"; one.role = "tab"; }
  const [upper, lower] = [make("div", "side-slots"), make("div", "side-slots scroll")];
  const turner = pager((step) => { page += step; fill(); });
  const view = at(make("div", "side-bag",
    at(row(name), 5, 4), at(row(head("Làm mới", () => fill())), 175, 4), at(make("div", "area", at(upper, 8, 8), at(turner.view, 45, 121)), 0, 21, 240, 146),
    at(row(goods, head("Cửa hàng", openShop)), 5, 170), at(row(head("Làm mới", () => fill())), 175, 170), at(make("div", "area", at(lower, 8, 8, 226, height - 203)), 0, 187, 240, height - 187)), BAG_LEFT, 33, 240, height);

  const slots = async (things: readonly Owned[], least: number): Promise<readonly HTMLElement[]> => {
    const all = await Promise.all(things.map(see));
    return [...all.map(({ thing, item }) => {
      const one = slot(item, () => { if (!bench.put(thing)) bench.tell("Không có ô nào nhận món này."); });
      [one.title, one.ariaLabel] = [item.name, item.name];
      return one;
    }), ...Array.from({ length: Math.max(0, least - all.length) }, () => slot(undefined))];
  };
  function fill(): void {
    const mine = ++turn;
    const above = [...bench.session.things.values()].filter((thing) => inBag(thing) && shelf.upper(thing, bench)).sort((one, two) => one.place - two.place);
    const pages = Math.max(1, Math.ceil(above.length / PER_PAGE));
    page = Math.min(page, pages - 1);
    turner.show(page, pages);
    const below = shelf.lower ? bagOf(bench.session.things, ({ equipment }) => !equipment) : [];
    Promise.all([slots(above.slice(page * PER_PAGE, (page + 1) * PER_PAGE), PER_PAGE), slots(below, PER_PAGE)]).then(([first, second]) => {
      if (mine !== turn) return;
      upper.replaceChildren(...first);
      lower.replaceChildren(...second);
    }).catch((error: unknown) => console.warn("The bag beside the workshop could not be drawn.", error));
  }
  return { view, draw(next) { if (next !== shelf) page = 0; shelf = next; name.textContent = next.name; fill(); } };
}
