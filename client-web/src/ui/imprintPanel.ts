/** "Bảng Khắc Ấn" in the places of the original: powder on sale and the sum of all pages at the left, the eight pages in the middle, the chosen page at the right. */
import "./imprintPanel.css";
import type { Value } from "../net/channel.ts";
import { numberOf } from "../game/hero.ts";
import { bookOf, givenBy, MOST_LEVEL, nextCost, OPEN_PRICE, PACKS, POWDER, PROPS, setInBag, totalOf, type Book, type Page, type Totals } from "../game/imprint.ts";
import type { Owned } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { imprintPages, number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { line, press, tabsAt, type Spot } from "./exact.ts";
import { button, panel, slot, type Item } from "./frame.ts";
import { see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { isUpright, tabRow } from "./tables.ts";

const WIDE = { width: 730, height: 500 };
const TALL = { width: 350, height: 625 };
const FAILED = "Chưa làm được. Hãy thử lại.";
const [GREY, BLUE] = ["#bdbdbd", "#5ab4ff"];
/** The first line of a list of numbers stands a little apart from the others. */
const FIRST_STEP = 20;
const STEP = 17;
const HALF = PROPS.length / 2;
/** Name, picture and words of the three pieces of fashion. */
const SET: readonly (readonly [name: Spot, picture: number, words: Spot])[] = [[[3, 83, 90, 20], 32, [3, 143, 90, 20]], [[92, 83, 90, 20], 120, [92, 143, 90, 20]], [[188, 83, 77, 20], 210, [188, 143, 77, 20]]];
const GUIDE = [
  "1. Kích hoạt trọn bộ 3 món thời trang vĩnh viễn của một trang thì mở được trang đó trong bảng khắc ấn.",
  "2. Dùng Ma Ấn Phẩm để thăng cấp trang, trang càng cao thì thuộc tính càng nhiều.",
  "3. Thuộc tính phụ thuộc vào nghề của nhân vật, nghề khác nhau nhận thuộc tính khác nhau.",
];
const rowTop = (index: number): number => (index === 0 ? 0 : FIRST_STEP + STEP * (index - 1));
const sample = (equipment: boolean, template: number, count = 1): Owned => ({ id: 0, equipment, template, place: 0, count, color: 0, stars: 0, prefix: 0, bound: false, bonuses: [] });

export class ImprintPanel {
  private box: HTMLElement | undefined;
  private pages: readonly Page[] = [];
  private book: Book = { levels: new Map(), left: [0, 0, 0, 0] };
  private isTall = false;
  private isOpening = false;
  private isBusy = false;
  private pack = 0;
  private chosen: Page | undefined;
  private level = 1;
  private turn = 0;
  private readonly shop = make("div", "well imprint-shop");
  private readonly sums = make("section", "well imprint-sums");
  private readonly list = make("div", "imprint-list scroll");
  private readonly about = make("section", "well imprint-page");
  private readonly redraw = (): void => this.draw();

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.listen("onMYTCData", (news: Value | undefined) => this.learn(bookOf(news)));
  }
  toggle(): void {
    if (this.box) return this.close();
    if (this.isOpening) return;
    this.isOpening = true;
    void attempt(this.session, this.tell, this.open(), "Chưa mở được Bảng Khắc Ấn.").then(() => { this.isOpening = false; });
  }
  private async open(): Promise<void> {
    [this.pages] = await Promise.all([imprintPages(), this.session.ask("getMYTCDataView")]);
    [this.chosen, this.pack, this.isTall] = [undefined, 0, isUpright()];
    const tabs = tabRow("Mua Ma Ấn Phẩm", PACKS.map(({ tab }) => ({ name: tab })), (index) => { this.pack = index; this.show(this.drawShop()); });
    const help = button("Hướng dẫn", "plain", () => this.guide());
    if (this.isTall) at(help, 252, 594, 86, 25); else at(help, 634, 474, 78, 22);
    help.className = "imprint-help";
    const back = make("div", "imprint-back");
    const middle = make("div", "well");
    const parts = this.isTall
      ? [tabsAt(tabs, 10, 40, [48, 48, 50, 50]), at(this.shop, 8, 60, 205, 100), at(middle, 216, 42, 126, 118), at(this.list, 220, 48, 118, 106), at(this.about, 33, 164, 283, 428), at(this.sums, 33, 164, 283, 428)]
      : [at(back, 1, 32, 728, 467), tabsAt(tabs, 16, 47, [41, 41, 41, 41]), at(this.shop, 14, 66, 205, 100), at(this.sums, 14, 166, 205, 312), at(middle, 221, 42, 211, 439), at(this.list, 225, 49, 203, 425), at(this.about, 437, 42, 283, 439)];
    this.box = originalWindow("Bảng Khắc Ấn", this.isTall ? TALL : WIDE, () => this.close(), ...parts, help);
    this.box.classList.add("imprints");
    this.box.classList.toggle("tall", this.isTall);
    this.session.selfChanged.add(this.redraw);
    this.session.thingsChanged.add(this.redraw);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.session.selfChanged.delete(this.redraw);
    this.session.thingsChanged.delete(this.redraw);
  }
  private learn(book: Book): void {
    this.book = book;
    if (this.chosen) this.level = this.levelOf(this.chosen) || 1;
    this.draw();
  }
  private levelOf(page: Page): number { return this.book.levels.get(page.id) ?? 0; }
  private job(): number { return numberOf(this.session.self, "classId"); }
  private show(drawn: Promise<void>): void { drawn.catch((error: unknown) => this.tell(wordsOf(error))); }
  /** The answer of the server comes as onMYTCData, and a refusal as its own note. */
  private run(call: string, ...args: readonly Value[]): void {
    if (this.isBusy) return;
    this.isBusy = true;
    void attempt(this.session, this.tell, this.session.ask(call, ...args), FAILED).finally(() => { this.isBusy = false; });
  }
  private draw(): void {
    if (!this.box) return;
    this.drawList();
    this.drawSums();
    this.show(this.drawShop());
    this.show(this.drawPage());
  }

  private async drawShop(): Promise<void> {
    const index = this.pack;
    const pack = PACKS[index]!;
    const left = this.book.left[index]!;
    const { item } = await see(sample(false, POWDER, pack.count));
    if (index !== this.pack) return;
    const cost = `${number.format(pack.price)} ${pack.money}`;
    const buy = press("Mua", [69, 73, 50, 23], "main", () => askBox(this.ui, "Mua Ma Ấn Phẩm", `Xác nhận tiêu phí ${cost} mua ${pack.count} Ma Ấn Phẩm?`, "Đồng ý", () => this.run("buyMYyanliao", this.session.me, index + 1)));
    buy.disabled = left === 0;
    this.shop.style.backgroundImage = `url("/art/events/imprint-pack-${index + 1}.png")`;
    this.shop.replaceChildren(at(slot(item), 21, 12), line(`Chứa Ma Ấn Phẩm * ${pack.count}`, [72, 8, 130, 20]), line(`Giá: ${cost}`, [72, 28, 130, 20]), line(`Lượt mua còn lại: ${left}/${pack.daily} lượt`, [18, 52, 183, 20]), buy);
  }
  private drawSums(): void {
    const total = totalOf(this.pages, this.book, this.job());
    this.sums.hidden = this.isTall && this.chosen !== undefined;
    this.sums.replaceChildren(line("Tổng Thuộc tính tăng:", [23, 10, 170, 17], { tag: "h3" }), ...PROPS.map(([prop, name], index) => line(`${name}: ${number.format(total.get(prop) ?? 0)}`, [23, 29 + rowTop(index), 170, 20])));
  }
  private drawList(): void {
    const height = this.isTall ? 40 : 48;
    const focused = [...this.list.children].indexOf(document.activeElement as HTMLElement);
    const row = (name: string, about: string, isChosen: boolean, quality: string, done: () => void): HTMLElement => {
      const element = make("button", "imprint-row", make("span", "", name), make("span", "", about));
      Object.assign(element, { type: "button", ariaPressed: String(isChosen) });
      element.dataset.quality = quality;
      element.style.height = `${height}px`;
      element.addEventListener("click", done);
      return element;
    };
    const all = this.pages.map((page) => {
      const level = this.levelOf(page);
      return row(page.name, level > 0 ? `Lv: ${level}` : "", page === this.chosen, level > 0 ? "green" : "blue", () => this.choose(page));
    });
    this.list.replaceChildren(...(this.isTall ? [row("Tổng cộng", "", !this.chosen, "common", () => this.choose(undefined))] : []), ...all);
    if (focused >= 0) (this.list.children[focused] as HTMLElement | undefined)?.focus({ preventScroll: true });
  }
  private choose(page: Page | undefined): void {
    this.chosen = page;
    this.level = (page && this.levelOf(page)) || 1;
    this.draw();
  }

  private async drawPage(): Promise<void> {
    const page = this.chosen;
    const turn = ++this.turn;
    this.about.hidden = this.isTall && !page;
    if (!page) return this.about.replaceChildren();
    const top = this.levelOf(page) > 0 ? await this.opened(page) : await this.shut(page);
    if (turn !== this.turn) return;
    this.about.replaceChildren(...top, ...this.numbers(givenBy(page, this.level, this.job()), page));
  }
  private async shut(page: Page): Promise<readonly HTMLElement[]> {
    const has = setInBag(page, this.session.things);
    const items = await Promise.all(page.set.map(async (template) => (await see(sample(true, template))).item));
    const isReady = has.every(Boolean);
    const pieces = items.flatMap((item: Item, index) => {
      const [name, left, words] = SET[index]!;
      const picture = at(slot(item), left, 107, 34, 34);
      picture.classList.toggle("missing", !has[index]);
      return [line(item.name, name, { align: "center", color: BLUE }), picture, line(has[index] ? "Đã ở trong túi" : "Chưa ở trong túi", words, { align: "center", color: GREY })];
    });
    const cost = number.format(OPEN_PRICE);
    const open = press(`Mất ${cost} vàng để kích hoạt`, [56, 171, 171, 25], "plain", () => {
      if (!isReady) return this.tell("Vui lòng bảo đảm trong túi có 3 loại thời trang trên (chỉ có thể kích hoạt thời trang vĩnh viễn)");
      askBox(this.ui, page.name, `Xác nhận mất ${cost} vàng để kích hoạt tất cả bộ thời trang?`, "Kích hoạt", () => this.run("activeMYTCItem", page.id));
    });
    return [line(page.name, [42, 13, 200, 27], { size: 14, align: "center", tag: "h3" }), line("Bộ thời trang vĩnh viễn cần kích hoạt:", [30, 59, 248, 27]), ...pieces, open];
  }
  private async opened(page: Page): Promise<readonly HTMLElement[]> {
    const level = this.levelOf(page);
    const cost = nextCost(page, level);
    const { item } = await see(sample(false, POWDER, cost ?? 0));
    const raise = press("Thăng cấp", [90, 136, 104, 22], "plain", () => askBox(this.ui, page.name, `Thăng cấp bộ này cần ${cost} Ma Ấn Phẩm?`, "Thăng cấp", () => this.run("updateMYTCItem", page.id)));
    raise.disabled = cost === undefined;
    return [line(`${page.name} lv. [${level}]`, [64, 18, 155, 27], { size: 14, align: "center", tag: "h3" }), line(cost === undefined ? "Đã đạt cấp cao nhất" : "Vật thăng cấp:", [73, 56, 137, 20], { align: "center" }), at(slot(item), 125, 84), raise];
  }
  /** What the page gives at a level, with arrows to look at the other levels. */
  private numbers(given: Totals, page: Page): readonly HTMLElement[] {
    const arrow = (step: number, left: number): HTMLElement => {
      const element = press(step < 0 ? "‹" : "›", [left, 319, 12, 25], "plain", () => { this.level += step; this.show(this.drawPage().then(() => this.about.querySelector<HTMLElement>(`[data-step="${step}"]`)?.focus())); });
      element.classList.add("imprint-turn");
      element.dataset.step = String(step);
      element.ariaLabel = step < 0 ? "Cấp trước" : "Cấp sau";
      element.disabled = this.level + step < 1 || this.level + step > MOST_LEVEL;
      return element;
    };
    const mark = this.level === this.levelOf(page) ? " (LV hiện tại)" : "";
    return [line(`Thuộc tính lv${this.level}:${mark}`, [27, 230, 230, 27]), ...PROPS.map(([prop, name], index) => line(`${name}: ${number.format(given.get(prop) ?? 0)}`, [index < HALF ? 31 : 148, 257 + rowTop(index % HALF), index < HALF ? 114 : 112, 20])), arrow(-1, 7), arrow(1, 263)];
  }
  private guide(): void {
    this.ui.querySelector(":scope > .question")?.remove();
    const away = (): void => box.remove();
    const done = button("Đóng", "main", away);
    const box = panel("Bảng Khắc Ấn", away, ...GUIDE.map((words) => make("p", "", words)), make("div", "row", done));
    box.classList.add("question");
    this.ui.append(box);
    done.focus();
  }
}
