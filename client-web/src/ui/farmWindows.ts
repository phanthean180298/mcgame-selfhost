/** The three small windows of the manor: the shop of minerals, the store, and what happened. */
import { raidWords, type FarmData, type Mineral, type Pile, type Raid, type Store } from "../game/farm.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { button, slot } from "./frame.ts";
import { see } from "./itemView.ts";
import { originalWindow, pager } from "./original.ts";
import { isUpright } from "./tables.ts";

const RARE = "Hiếm";
export const portraitOf = ({ portrait, hue }: Mineral): HTMLImageElement => {
  const picture = Object.assign(make("img"), { src: `/art/farm/${portrait}`, alt: "", width: 48, height: 48 });
  if (hue) picture.style.filter = `hue-rotate(${hue}deg)`;
  return picture;
};
/** A press on a mineral takes it in hand. */
export function shopWindow({ minerals }: FarmData, pick: (mineral: Mineral) => void, close: () => void): HTMLElement {
  const plates = minerals.map((mineral) => {
    const { name, count, product, minutes, price, energy } = mineral;
    const plate = make("button", "plate farm-good", portraitOf(mineral), make("span", "", make("b", name.endsWith(RARE) ? "rare" : "", name), make("small", "", `${count} ${product}, đất nghỉ ${minutes} phút`), make("small", "price", `${number.format(price)} ngân phiếu, ${energy} năng lượng`)));
    plate.type = "button";
    plate.addEventListener("click", () => pick(mineral));
    return plate;
  });
  const box = originalWindow("Shop trang viên", isUpright() ? { width: 330, height: 520 } : { width: 500, height: 435 }, close, make("div", "well farm-goods scroll", ...plates));
  box.classList.add("farm-shop");
  return box;
}

const PLACES = 16;
export class StoreWindow {
  readonly box: HTMLElement;
  private readonly slots = make("div", "farm-slots");
  private readonly pages = pager((step) => { this.page += step; this.draw(); });
  private page = 0;
  private turn = 0;
  constructor(private store: Store, private readonly takeOne: (place: number) => void, takeAll: () => void, close: () => void) {
    this.box = originalWindow("Kho lương", { width: 210, height: 290 }, close, this.slots, this.pages.view, button("Nhận tất cả", "main", takeAll), make("p", "soft", "Bấm vào vật phẩm để bỏ vào túi"));
    this.box.classList.add("farm-store");
    this.draw();
  }
  show(store: Store): void { this.store = store; this.draw(); }
  private draw(): void {
    const pages = Math.floor(Math.max(0, ...this.store.keys()) / PLACES) + 1;
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.pages.show(this.page, pages);
    const turn = ++this.turn;
    const all = Array.from({ length: PLACES }, (_, index) => index + this.page * PLACES);
    void Promise.all(all.map((place) => this.slot(place, this.store.get(place)))).then((slots) => { if (turn === this.turn) this.slots.replaceChildren(...slots); });
  }
  private async slot(place: number, pile: Pile | undefined): Promise<HTMLElement> {
    if (!pile) return slot(undefined);
    const { item, count, color } = pile;
    const { item: seen } = await see({ id: 0, equipment: false, template: item, place, count, color, stars: 0, prefix: 0, bound: true, bonuses: [] });
    return slot(seen, () => this.takeOne(place));
  }
}

const moment = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
export function raidsWindow(raids: readonly Raid[], { minerals }: FarmData, close: () => void): HTMLElement {
  const nameOf = (item: number): string => minerals.find((mineral) => mineral.item === item)?.product ?? "vật phẩm";
  const lines = raids.map((raid) => make("li", "", make("time", "soft", moment.format(raid.time)), ` ${raidWords(raid, nameOf(raid.item))}`));
  const box = originalWindow("Sự kiện trang viên", { width: 330, height: 440 }, close, make("div", "well", lines.length > 0 ? make("ul", "farm-raids scroll", ...lines) : make("p", "soft empty", "Trang viên chưa có sự kiện nào.")));
  box.classList.add("farm-log");
  return box;
}
