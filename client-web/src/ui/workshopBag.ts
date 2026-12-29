/** The bag of the original that folds out at the right of the workshop: gear above, materials below. A pressed thing goes to the first place that takes it. */
import { bagOf, canMix, inBag, isAtHand, isGem } from "../game/workshop.ts";
import type { Owned } from "../game/items.ts";
import type { Bench } from "./bench.ts";
import { make } from "./dom.ts";
import { slot, type Item } from "./frame.ts";
import { hint } from "./hover.ts";
import { see } from "./itemView.ts";
import { at, pager, widenWindow } from "./original.ts";
import { colourTabs, type Colour } from "./petPick.ts";
import type { QuickShop } from "./quickShop.ts";

/** What the two boxes show beside a page. The pages for materials and gems have no lower box in the original, only the shop. */
export interface Shelf { readonly name: string; readonly upper: (thing: Owned, bench: Bench, work: string) => boolean; readonly lower: boolean }
/** On these pages of the wing window feathers are what the work is about. */
const FEATHER_WORKS: ReadonlySet<string> = new Set(["Thăng cấp lông vũ", "Dung hợp Lông Vũ"]);
export const SHELVES: Readonly<Record<"gear" | "material" | "gem" | "magic" | "pet" | "wing", Shelf>> = {
  gear: { name: "Trang bị", upper: ({ equipment, template }, { craft }) => equipment && craft.gear[template] !== undefined, lower: true },
  material: { name: "Ng.liệu", upper: (thing) => !thing.equipment && canMix(thing), lower: false },
  gem: { name: "Bảo thạch", upper: (thing, { craft }) => !thing.equipment && isGem(thing, craft), lower: false },
  magic: { name: "Thần khí", upper: ({ equipment, template }, { craft }) => equipment && craft.magic[template] !== undefined, lower: true },
  pet: { name: "Trang Bị Pet", upper: ({ equipment, template }, { craft }) => equipment && craft.pet[template] !== undefined, lower: true },
  wing: { name: "", upper: ({ equipment, template }, { craft }, work) => (FEATHER_WORKS.has(work) ? !equipment && craft.feathers[template] !== undefined : equipment && craft.wings[template] !== undefined), lower: true },
};
export const [BAG_LEFT, WITH_BAG, WITH_COLOURS] = [498, 750, 743];
const PER_ROW = 6;
/** One of the two boxes: where it stands in the bag, its rows and the place of its row with the pages. */
interface Box { readonly top: number; readonly height: number; readonly rows: number; readonly turner: number }
export interface BagShape { readonly height: number; readonly upper: Box; readonly heads: number; readonly lower: Box; readonly renews: boolean }
/** The bag of the workshop (EquipFuncBag) and the one of the training of pets (FuncBag). */
export const WORK_BAG: BagShape = { height: 352, upper: { top: 21, height: 146, rows: 3, turner: 121 }, heads: 170, lower: { top: 187, height: 165, rows: 3, turner: 141 }, renews: true };
export const PET_BAG: BagShape = { height: 289, upper: { top: 21, height: 114, rows: 2, turner: 89 }, heads: 144, lower: { top: 161, height: 128, rows: 2, turner: 102 }, renews: false };
const [SLOTS_LEFT, SLOTS_TOP, TURNER_LEFT, WIDTH] = [10.5, 9, 45, 240] as const;

/** One thing in the bag at the side: how it looks and what a press does. */
export interface Cell { readonly item: Item; readonly press: () => void; readonly about?: () => HTMLElement | Promise<HTMLElement>; /** Gear on the player or a pet stands first, with a mark. */ readonly worn?: boolean }
export type Later = () => Promise<Cell>;
export interface FoldBag { readonly view: HTMLElement; draw(name: string, above: readonly Later[], below: readonly Later[]): void }

const head = (words: string, press: () => void): HTMLButtonElement => {
  const one = make("button", "", words);
  one.type = "button";
  one.addEventListener("click", press);
  return one;
};
const row = (...heads: readonly HTMLElement[]): HTMLElement => make("div", "tabs", ...heads);

/** A box with places on pages. */
class Shelves {
  readonly view: HTMLElement;
  private readonly places = make("div", "side-slots");
  private readonly turner = pager((step) => { this.page += step; this.draw(); });
  private readonly perPage: number;
  private page = 0;
  private turn = 0;
  private all: readonly Later[] = [];
  constructor({ rows, turner }: Box) {
    this.perPage = rows * PER_ROW;
    this.view = make("div", "", at(this.places, SLOTS_LEFT, SLOTS_TOP), at(this.turner.view, TURNER_LEFT, turner));
  }
  first(): void { this.page = 0; }
  show(all: readonly Later[]): void { this.all = all; this.draw(); }
  private draw(): void {
    const turn = ++this.turn;
    const pages = Math.max(1, Math.ceil(this.all.length / this.perPage));
    this.page = Math.max(0, Math.min(this.page, pages - 1));
    this.turner.show(this.page, pages);
    Promise.all(this.all.slice(this.page * this.perPage, (this.page + 1) * this.perPage).map((cell) => cell())).then((cells) => {
      if (turn !== this.turn) return;
      this.places.replaceChildren(...cells.map(placeOf), ...Array.from({ length: this.perPage - cells.length }, () => slot(undefined)));
    }).catch((error: unknown) => console.warn("The bag at the side could not be drawn.", error));
  }
}
function placeOf({ item, press, about, worn }: Cell): HTMLElement {
  const one = slot(item, press);
  one.ariaLabel = item.name;
  if (worn) { one.classList.add("on-body"); one.ariaLabel += ", đang mặc"; }
  if (about) return hint(one, about);
  one.title = item.name;
  return one;
}

/** The bag itself: one box above, and below it the bag or the shop. `kinds` are tabs in place of the name above; a press on one shows the first page. */
export function foldBag(left: number, shape: BagShape, shop: QuickShop, renew: () => void, kinds?: (first: () => void) => HTMLElement): FoldBag {
  const [upper, lower] = [new Shelves(shape.upper), new Shelves(shape.lower)];
  shop.shape(shape.lower.rows, shape.lower.turner);
  const below = at(make("div", "area", lower.view), 0, shape.lower.top, WIDTH, shape.lower.height);
  const turn = (isShop: boolean) => (): void => {
    below.replaceChildren(isShop ? shop.view : lower.view);
    [goods.ariaSelected, sale.ariaSelected] = [String(!isShop), String(isShop)];
    if (isShop) shop.draw(); else renew();
  };
  const [name, goods, sale] = [head("", () => { upper.first(); renew(); }), head("Túi đồ", turn(false)), head("Cửa hàng", turn(true))];
  for (const one of [name, goods, sale]) { one.role = "tab"; one.ariaSelected = String(one !== sale); }
  const renews = (top: number): readonly HTMLElement[] => (shape.renews ? [at(row(head("Làm mới", () => { renew(); shop.draw(); })), 175, top)] : []);
  const view = at(make("div", "side-bag",
    kinds ? at(kinds(() => { upper.first(); renew(); }), 5, 4) : at(row(name), 5, 4), ...renews(4), at(make("div", "area", upper.view), 0, shape.upper.top, WIDTH, shape.upper.height),
    at(row(goods, sale), 5, shape.heads), ...renews(shape.heads), below), left, 33, WIDTH, shape.height);
  return { view, draw(words, above, lying) { if (words !== name.textContent) upper.first(); name.textContent = words; upper.show(above); lower.show(lying); } };
}
/** The handle at the right edge folds the bag out. */
export function bagHandle(box: HTMLElement, view: HTMLElement, [left, top]: readonly [number, number], [folded, wide]: readonly [number, number], changed: (opens: boolean) => void): HTMLButtonElement {
  const handle = at(make("button", "fold work-handle"), left, top, 12, 155);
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

/** Wings and feathers are sorted by colour, in the bag that also stands beside the training of pets. */
export function sideBag(bench: Bench, shop: QuickShop, work: () => string, isByColour: boolean): { readonly view: HTMLElement; draw(shelf: Shelf): void } {
  let colour: Colour;
  let shelf = SHELVES.gear;
  const cell = (thing: Owned): Later => async () => ({ item: (await see(thing)).item, worn: thing.equipment && !inBag(thing), press: () => { if (!bench.put(thing)) bench.tell("Không có ô nào nhận món này."); } });
  const bag = foldBag(BAG_LEFT, isByColour ? PET_BAG : WORK_BAG, shop, () => draw(shelf), isByColour ? (first) => colourTabs(() => colour, (next) => { colour = next; first(); }) : undefined);
  function draw(next: Shelf): void {
    shelf = next;
    const above = [...bench.session.things.values()].filter((thing) => isAtHand(thing) && shelf.upper(thing, bench, work()) && (colour === undefined || (bench.craft.feathers[thing.template]?.[1] ?? thing.color) === colour)).sort((one, two) => one.place - two.place);
    const below = shelf.lower ? bagOf(bench.session.things, (thing) => !thing.equipment && !shelf.upper(thing, bench, work()) && bench.takes(thing)) : [];
    bag.draw(shelf.name, above.map(cell), below.map(cell));
    shop.show(({ thing }) => !thing.equipment && bench.takes(thing));
  }
  return { view: bag.view, draw };
}
