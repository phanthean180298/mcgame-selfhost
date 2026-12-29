/** The bag of the original that folds out at the right of the workshop: gear above, materials below. A pressed thing goes to the first place that takes it. */
import { bagOf, canMix, inBag, isAtHand, isGem } from "../game/workshop.ts";
import type { Owned } from "../game/items.ts";
import type { Bench } from "./bench.ts";
import { make } from "./dom.ts";
import { slot, type Item } from "./frame.ts";
import { hint } from "./hover.ts";
import { see } from "./itemView.ts";
import { at, pager, widenWindow } from "./original.ts";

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

/** One thing in the bag at the side: how it looks and what a press does. */
export interface Cell { readonly item: Item; readonly press: () => void; readonly about?: () => HTMLElement | Promise<HTMLElement>; /** Gear on the player or a pet stands first, with a mark. */ readonly worn?: boolean }
export type Later = () => Promise<Cell>;
export interface FoldBag { readonly view: HTMLElement; draw(name: string, above: readonly Later[], below: readonly Later[]): void }

/** The bag itself, with pages above and a long box below. `kinds` are tabs in place of the name above; a press on one shows the first page. */
export function foldBag(left: number, height: number, openShop: () => void, renew: () => void, kinds?: (first: () => void) => HTMLElement): FoldBag {
  let page = 0;
  let turn = 0;
  let [first, second]: readonly (readonly Later[])[] = [[], []];
  const head = (words: string, press: () => void): HTMLButtonElement => {
    const one = make("button", "", words);
    one.type = "button";
    one.addEventListener("click", press);
    return one;
  };
  const row = (...heads: readonly HTMLElement[]): HTMLElement => make("div", "tabs", ...heads);
  const [name, goods] = [head("", () => { page = 0; renew(); }), head("Túi đồ", renew)];
  for (const one of [name, goods]) { one.ariaSelected = "true"; one.role = "tab"; }
  const [upper, lower] = [make("div", "side-slots"), make("div", "side-slots scroll")];
  const turner = pager((step) => { page += step; fill(); });
  const view = at(make("div", "side-bag",
    kinds ? at(kinds(() => { page = 0; renew(); }), 3, 4) : at(row(name), 5, 4), at(row(head("Làm mới", renew)), kinds ? 195 : 175, 4), at(make("div", "area", at(upper, 8, 8), at(turner.view, 45, 121)), 0, 21, 240, 146),
    at(row(goods, head("Cửa hàng", openShop)), 5, 170), at(row(head("Làm mới", renew)), 175, 170), at(make("div", "area", at(lower, 8, 8, 226, height - 203)), 0, 187, 240, height - 187)), left, 33, 240, height);

  const slots = async (cells: readonly Later[]): Promise<readonly HTMLElement[]> => {
    const all = await Promise.all(cells.map((cell) => cell()));
    return [...all.map(({ item, press, about, worn }) => {
      const one = slot(item, press);
      one.ariaLabel = item.name;
      if (worn) { one.classList.add("on-body"); one.ariaLabel += ", đang mặc"; }
      if (about) return hint(one, about);
      one.title = item.name;
      return one;
    }), ...Array.from({ length: Math.max(0, PER_PAGE - all.length) }, () => slot(undefined))];
  };
  function fill(): void {
    const mine = ++turn;
    const pages = Math.max(1, Math.ceil(first!.length / PER_PAGE));
    page = Math.min(page, pages - 1);
    turner.show(page, pages);
    Promise.all([slots(first!.slice(page * PER_PAGE, (page + 1) * PER_PAGE)), slots(second!)]).then(([above, below]) => {
      if (mine !== turn) return;
      upper.replaceChildren(...above);
      lower.replaceChildren(...below);
    }).catch((error: unknown) => console.warn("The bag at the side could not be drawn.", error));
  }
  return { view, draw(words, above, below) { if (words !== name.textContent) page = 0; name.textContent = words; [first, second] = [above, below]; fill(); } };
}
/** The handle at the right edge folds the bag out. */
export function bagHandle(box: HTMLElement, view: HTMLElement, [left, top]: readonly [number, number], [folded, wide]: readonly [number, number], changed: (opens: boolean) => void): HTMLButtonElement {
  const handle = at(make("button", "work-handle"), left, top, 12, 155);
  Object.assign(handle, { type: "button", ariaLabel: "Mở túi đồ bên cạnh", ariaExpanded: "false" });
  handle.addEventListener("click", () => {
    const opens = !view.isConnected;
    handle.ariaExpanded = String(opens);
    if (opens) box.append(view); else view.remove();
    widenWindow(box, opens ? wide : folded);
    changed(opens);
  });
  return handle;
}

export function sideBag(bench: Bench, openShop: () => void, height: number): { readonly view: HTMLElement; draw(shelf: Shelf): void } {
  let shelf = SHELVES.gear;
  const cell = (thing: Owned): Later => async () => ({ item: (await see(thing)).item, worn: thing.equipment && !inBag(thing), press: () => { if (!bench.put(thing)) bench.tell("Không có ô nào nhận món này."); } });
  const bag = foldBag(BAG_LEFT, height, openShop, () => draw(shelf));
  function draw(next: Shelf): void {
    shelf = next;
    const above = [...bench.session.things.values()].filter((thing) => isAtHand(thing) && shelf.upper(thing, bench)).sort((one, two) => one.place - two.place);
    const below = shelf.lower ? bagOf(bench.session.things, ({ equipment }) => !equipment) : [];
    bag.draw(shelf.name, above.map(cell), below.map(cell));
  }
  return { view: bag.view, draw };
}
