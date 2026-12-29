/** Sets and pieces of the wardrobe as things in places: a bag of them with pages, and the box that shows what was won. */
import type { DressSet, Pile, WardrobeData } from "../game/wardrobe.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { slot, type Item } from "./frame.ts";
import { QUALITIES } from "./itemView.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";

const [COLUMNS, STEP, PLACE] = [5, 40, 34];
const ON_A_PAGE = 25;
const WON_ROWS = 2;
const WON_ON_A_PAGE = COLUMNS * WON_ROWS;

export const pictureOf = (path: string): string => `/art/icons/${path}`;
export const itemOf = ({ name, words, picture, color }: DressSet, count: number): Item => ({ name, picture: pictureOf(picture), quality: QUALITIES[color] ?? "common", count, tip: () => make("div", "", make("b", "", name), make("p", "", words)) });

/** 25 places with pages. */
export class SetBag {
  readonly view = make("div");
  private page = 0;
  private piles: readonly Pile[] = [];
  private readonly pages = pager((step) => { this.page += step; this.draw(); });
  private readonly places = make("div");
  constructor(left: number, top: number, private readonly data: () => WardrobeData | undefined, private readonly pressed?: (set: number) => void) {
    this.view.append(this.places, at(this.pages.view, left + 23, top + 207, 149, 20));
    [this.left, this.top] = [left, top];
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
  const things = make("div");
  const turn = pager((step) => { page = Math.min(pages - 1, Math.max(0, page + step)); draw(); });
  const draw = (): void => {
    turn.show(page, pages);
    const shown = won.slice(page * WON_ON_A_PAGE, (page + 1) * WON_ON_A_PAGE);
    const left = (240 - (Math.min(shown.length, COLUMNS) * STEP - (STEP - PLACE))) / 2;
    things.replaceChildren(...shown.flatMap(([set, count], index) => { const about = data.sets[set]; return about ? [at(slot(itemOf(about, count)), left + (index % COLUMNS) * STEP, 72 + Math.floor(index / COLUMNS) * STEP, PLACE, PLACE)] : []; }));
  };
  const close = (): void => dropWindow(box);
  const box = originalWindow("Tủ đồ", { width: 240, height: 226 }, close, line("Chúc mừng bạn nhận được", [10, 44, 220, 20], { align: "center", color: "#ffdf71" }), things, ...(pages > 1 ? [at(turn.view, 46, 156, 149, 20)] : []), press("Xác nhận", [85, 186, 70, 23], "plain", close));
  draw();
  showWindow(ui, box);
}
