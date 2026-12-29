/** The three small windows of the manor: the shop of minerals, the store, and what happened. */
import { raidWords, type FarmData, type Mineral, type Pile, type Raid, type Store } from "../game/farm.ts";
import { hueFilter } from "../world/hue.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, price, tabsAt } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { see } from "./itemView.ts";
import { at, originalWindow } from "./original.ts";
import { isUpright, tabRow } from "./tables.ts";

export const portraitOf = ({ portrait, hue }: Mineral): HTMLImageElement => {
  const picture = Object.assign(make("img"), { src: `/art/farm/${portrait}`, alt: "", width: 48, height: 48 });
  picture.style.filter = hueFilter(hue);
  return picture;
};
/** A press on a mineral takes it in hand. */
export function shopWindow({ minerals }: FarmData, pick: (mineral: Mineral) => void, close: () => void): HTMLElement {
  const across = isUpright() ? 2 : 3;
  const plates = minerals.map((mineral, index) => {
    const { name, count, product, minutes, price: cost, energy } = mineral;
    const plate = at(make("button", "plate farm-good", at(portraitOf(mineral), 5, 5, 32, 32), line(name, [36, 2, 83, 18]), ...price(String(cost), 32, 22, "silver")), 7 + 128 * (index % across), 8 + 47 * Math.floor(index / across), 120, 41);
    plate.type = "button";
    plate.addEventListener("click", () => pick(mineral));
    return hint(plate, () => `${name}\n${count} ${product}, đất nghỉ ${minutes} phút\n${number.format(cost)} ngân phiếu, ${energy} năng lượng`);
  });
  const [width, height] = isUpright() ? [260, 250] : [390, 220];
  return originalWindow("Shop trang viên", { width: width + 30, height: height + 80 }, close, at(make("div", "well", ...plates), 15, 40, width, height));
}

const PLACES = 16;
export class StoreWindow {
  readonly box: HTMLElement;
  private readonly slots = make("div", "farm-slots");
  private readonly next = press("Sau", [120, 200, 31, 23], "plain", () => { this.page += 1; this.draw(); });
  private page = 0;
  private turn = 0;
  constructor(private store: Store, private readonly takeOne: (place: number) => void, takeAll: () => void, close: () => void) {
    this.box = originalWindow("Kho lương", { width: 200, height: 260 }, close, this.slots, press("Nhận tất cả", [25, 200, 73, 23], "plain", takeAll), this.next, line("*Bấm vào vật phẩm để bỏ vào túi", [6, 230, 188, 20]));
    this.draw();
  }
  show(store: Store): void { this.store = store; this.draw(); }
  private draw(): void {
    const pages = Math.floor(Math.max(0, ...this.store.keys()) / PLACES) + 1;
    /** After the last page the first one comes again. */
    this.page = this.page < pages ? this.page : 0;
    this.next.disabled = pages < 2;
    const turn = ++this.turn;
    const all = Array.from({ length: PLACES }, (_, index) => index + this.page * PLACES);
    void Promise.all(all.map((place) => this.slot(place, this.store.get(place)))).then((slots) => { if (turn === this.turn) this.slots.replaceChildren(...slots.map((one, index) => at(one, 25 + 38 * (index % 4), 41 + 38 * Math.floor(index / 4), 34, 34))); });
  }
  private async slot(place: number, pile: Pile | undefined): Promise<HTMLElement> {
    if (!pile) return slot(undefined);
    const { item, count, color } = pile;
    const { item: seen } = await see({ id: 0, equipment: false, template: item, place, count, color, stars: 0, prefix: 0, bound: true, bonuses: [] });
    return slot(seen, () => this.takeOne(place));
  }
}

const moment = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
export function raidsWindow(raids: readonly Raid[], replays: readonly string[], { minerals }: FarmData, close: () => void): HTMLElement {
  const nameOf = (item: number): string => minerals.find((mineral) => mineral.item === item)?.product ?? "vật phẩm";
  const lines = raids.map((raid) => make("li", "", make("time", "soft", moment.format(raid.time)), ` ${raidWords(raid, nameOf(raid.item))}`));
  const shown = (text: string, all: readonly HTMLElement[]): HTMLElement => at(all.length > 0 ? make("ul", "farm-raids scroll", ...all) : make("p", "farm-raids", text), 10, 65, 330, 355);
  const pages = [shown("Trang viên chưa có sự kiện nào.", lines), shown("Chưa có trận đấu nào được lưu.", replays.map((name) => make("li", "", name)))];
  const show = (chosen: number): void => pages.forEach((page, index) => { page.hidden = index !== chosen; });
  show(0);
  return originalWindow("Sự kiện trang viên", { width: 350, height: 440 }, close, tabsAt(tabRow("Sự kiện trang viên", [{ name: "Tiêu chí trang viên" }, { name: "Báo danh thi đấu" }], show), 5, 40, [109, 101]), ...pages);
}
