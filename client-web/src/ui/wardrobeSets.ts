/** Sets and pieces of the wardrobe as things in places: a bag of them with pages, and the box that shows what was won. */
import type { DressSet, Pile, WardrobeData } from "../game/wardrobe.ts";
import { make } from "./dom.ts";
import { slot, type Item, type Quality } from "./frame.ts";
import { QUALITIES } from "./itemView.ts";
import { showBox } from "./ask.ts";
import { at, pager } from "./original.ts";

const [COLUMNS, STEP, PLACE] = [5, 40, 34];
const ON_A_PAGE = 25;
const WON_ROWS = 2;
const WON_ON_A_PAGE = COLUMNS * WON_ROWS;

export const pictureOf = (path: string): string => `/art/icons/${path}`;
export const colourOf = ({ color }: DressSet): Quality => QUALITIES[color] ?? "common";
/** A set has no coloured rim around its place, only its name is coloured. */
export function itemOf(set: DressSet, count: number): Item {
  const tip = (): HTMLElement => {
    const name = make("b", "set-name", set.name);
    name.dataset.quality = colourOf(set);
    return make("div", "", name, make("p", "set-words", set.words));
  };
  return { name: set.name, picture: pictureOf(set.picture), quality: "common", count, tip };
}

/** 25 places with pages. */
export class SetBag {
  readonly view = make("div");
  private page = 0;
  private piles: readonly Pile[] = [];
  private readonly pages = pager((step) => { this.page += step; this.draw(); });
  private readonly places = make("div");
  private readonly pressed: ((set: number) => void) | undefined;
  constructor(left: number, top: number, private readonly data: () => WardrobeData | undefined, { pagesAt = 307, pressed }: { readonly pagesAt?: number; readonly pressed?: (set: number) => void } = {}) {
    this.view.append(this.places, at(this.pages.view, left + 23, pagesAt, 149, 20));
    [this.left, this.top, this.pressed] = [left, top, pressed];
  }
  private readonly left: number;
  private readonly top: number;
  show(piles: readonly Pile[]): void {
    this.piles = piles;
    this.draw();
  }
  private draw(): void {
    const { piles, pressed } = this;
    const pages = Math.max(1, Math.ceil(piles.length / ON_A_PAGE));
    this.page = Math.min(Math.max(this.page, 0), pages - 1);
    this.pages.show(this.page, pages);
    const from = this.page * ON_A_PAGE;
    this.places.replaceChildren(...Array.from({ length: ON_A_PAGE }, (_, index) => {
      const [set, count] = piles[from + index] ?? [0, 0];
      const about = this.data()?.sets[set];
      return at(slot(about && itemOf(about, count), about && pressed ? () => pressed(set) : undefined), this.left + (index % COLUMNS) * STEP, this.top + Math.floor(index / COLUMNS) * STEP, PLACE, PLACE);
    }));
  }
}
/** "Chúc mừng bạn nhận được" with everything that was won, ten to a page. */
export function showWon(ui: HTMLElement, data: WardrobeData, won: readonly Pile[]): void {
  let page = 0;
  const pages = Math.ceil(won.length / WON_ON_A_PAGE);
  const things = make("div", "won-sets");
  const turn = pager((step) => { page = Math.min(pages - 1, Math.max(0, page + step)); draw(); });
  const draw = (): void => {
    turn.show(page, pages);
    const shown = won.slice(page * WON_ON_A_PAGE, (page + 1) * WON_ON_A_PAGE);
    things.replaceChildren(...shown.flatMap(([set, count]) => { const about = data.sets[set]; return about ? [slot(itemOf(about, count))] : []; }));
  };
  draw();
  turn.view.classList.add("won-pages");
  showBox(ui, "Tủ đồ", ["Chúc mừng bạn nhận được", things, ...(pages > 1 ? [turn.view] : [])], "Xác nhận");
}
