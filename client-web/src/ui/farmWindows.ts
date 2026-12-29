/** The three small windows of the manor: the shop of minerals, the store, and what happened. */
import { raidWords, yieldWords, type FarmData, type Mineral, type Pile, type Raid, type Replay, type Store } from "../game/farm.ts";
import { hueFilter } from "../world/hue.ts";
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
    const { name, minutes, price: cost } = mineral;
    const plate = at(make("button", "plate farm-good", at(portraitOf(mineral), 5, 5, 32, 32), line(name, [36, 2, 83, 18]), ...price(String(cost), 32, 22, "silver")), 7 + 128 * (index % across), 8 + 47 * Math.floor(index / across), 120, 41);
    plate.type = "button";
    plate.addEventListener("click", () => pick(mineral));
    return hint(plate, () => `${name}\n${yieldWords(mineral)}\nChờ: ${minutes} phút`);
  });
  const [width, height] = isUpright() ? [260, 250] : [390, 220];
  return originalWindow("Shop trang viên", { width: width + 30, height: height + 80 }, close, at(make("div", "well", ...plates), 15, 40, width, height));
}

const PLACES = 16;
/** The original shows ten fights that were kept. */
const KEPT = 10;
export class StoreWindow {
  readonly box: HTMLElement;
  private readonly slots = make("div", "farm-slots");
  private readonly next = press("Sau", [120, 200, 31, 23], "plain", () => { this.page += 1; this.draw(); });
  private page = 0;
  private turn = 0;
  constructor(private store: Store, private readonly takeOne: (place: number) => void, takeAll: () => void, close: () => void) {
    this.box = originalWindow("Kho lương", { width: 200, height: 260 }, close, this.slots, press("Nhận tất cả", [25, 200, 73, 23], "plain", takeAll), this.next, line("*Nhấp đôi vật phẩm để bỏ vào túi", [6, 230, 188, 20]));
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
    const element = slot(seen, () => undefined);
    element.addEventListener("dblclick", () => this.takeOne(place));
    element.addEventListener("keydown", ({ key }) => { if (key === "Enter") this.takeOne(place); });
    return element;
  }
}

const two = (count: number): string => String(count).padStart(2, "0");
/** Month and day first, as in the original. */
const momentOf = (time: number): string => { const day = new Date(time); return `${two(day.getMonth() + 1)}-${two(day.getDate())} ${two(day.getHours())}:${two(day.getMinutes())}`; };
/** What can be done with the fights of the two pages. */
export interface RaidDeeds { save(raid: Raid): void; play(id: string): void; more(replay: Replay, x: number, y: number): void; close(): void }
const [NAME, NEWS, SAVED] = ["Sự kiện trang viên", "Tiêu chí trang viên", "Báo danh thi đấu"];
export function raidsWindow(raids: readonly Raid[], replays: readonly Replay[], { minerals }: FarmData, first: number, { save, play, more, close }: RaidDeeds): HTMLElement {
  const nameOf = (item: number): string => minerals.find((mineral) => mineral.item === item)?.product ?? "vật phẩm";
  const word = (words: string, done: () => void): HTMLButtonElement => {
    const one = Object.assign(make("button", "farm-word", `[${words}]`), { type: "button" } as const);
    one.addEventListener("click", done);
    return one;
  };
  const lines = raids.map((raid) => make("li", "", `${momentOf(raid.time)}: ${raidWords(raid, nameOf(raid.item))}`, ...(raid.fight ? [make("br"), word("Chiến cuộc", () => play(raid.fight)), word("Lưu clip", () => save(raid))] : [])));
  const kept = replays.slice(0, KEPT).map((replay, index) => at(make("div", "farm-kept", line(replay.words, [5, 5, 230, 20]), press("Phát", [240, 4, 38, 22], "plain", () => play(replay.id)),
    press("Thao tác", [280, 4, 38, 22], "plain", () => { const { right, top } = document.activeElement!.getBoundingClientRect(); more(replay, right, top); })), 5, 5 + 35 * index, 320, 30));
  const pages = [at(make("ul", "farm-raids scroll", ...lines), 10, 65, 330, 355), at(make("div", "farm-raids", ...kept), 10, 65, 330, 355)];
  const show = (chosen: number): void => pages.forEach((page, index) => { page.hidden = index !== chosen; });
  const row = tabRow(NAME, [{ name: NEWS }, { name: SAVED }], show);
  const window = originalWindow(NAME, { width: 350, height: 440 }, close, tabsAt(row, 5, 40, [109, 101]), ...pages);
  show(first);
  row.querySelectorAll("button").forEach((button, index) => { button.ariaSelected = String(index === first); });
  return window;
}
