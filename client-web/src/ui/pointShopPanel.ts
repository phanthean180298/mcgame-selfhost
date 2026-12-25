/** The shops that take points, in the places of the original (NpcShopPanel): six goods a page. */
import "./pointShopPanel.css";
import { numberOf } from "../game/hero.ts";
import { exchange, leftOf, limitWords, takenBy, type PointGood, type PointShop, type Taken } from "../game/pointShop.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { number, pointShops } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, tabsAt } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see, type Seen } from "./itemView.ts";
import { askNumber } from "./numberBox.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const [ACROSS, PAGE, TAB_WIDTH] = [2, 6, 95];
/** The original leaves out the points of this shop. */
const SILENT = 4;

export class PointShopPanel {
  private box: HTMLElement | undefined;
  private id = 0;
  private shop: PointShop | undefined;
  private taken: Taken = {};
  private tab = 0;
  private page = 0;
  private turn = 0;
  private readonly goods = make("div");
  private readonly money = line("", [35, 75, 230, 20]);
  private readonly turner = pager((step) => { this.page += step; void this.draw(); });

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.listen("openShopById", (id) => void attempt(session, tell, this.open(Number(id)), "Chưa mở được cửa hàng này."));
    session.selfChanged.add(() => { if (this.box) this.drawMoney(); });
  }
  private close(): void { dropWindow(this.box); this.box = undefined; }
  private async open(id: number): Promise<void> {
    const [shops, taken] = await Promise.all([pointShops(), takenBy(this.session)]);
    const shop = shops[id];
    if (!shop) throw new Error("Cửa hàng này chưa có trong dữ liệu.");
    this.close();
    [this.id, this.shop, this.taken, this.tab, this.page] = [id, shop, taken, 0, 0];
    const tabs = tabsAt(tabRow(shop.name, shop.tabs.map((name) => ({ name })), (index) => { [this.tab, this.page] = [index, 0]; void this.draw(); }), 25, 41, shop.tabs.map((_, __, all) => (all.length === 1 ? 2 * TAB_WIDTH : TAB_WIDTH)));
    this.box = originalWindow(shop.name, { width: 525, height: 410 }, () => this.close(), tabs, at(make("div", "well"), 15, 60, 495, 330), at(make("div", "well thin"), 25, 70, 475, 30),
      this.money, line(shop.hint, [225, 75, 268, 20], { align: "right", color: "#ffd700" }), this.goods, at(this.turner.view, 188, 360));
    this.box.classList.add("point-shop");
    this.drawMoney();
    await this.draw();
    showWindow(this.ui, this.box);
  }
  private drawMoney(): void {
    const { score, key } = this.shop!;
    this.money.textContent = this.id === SILENT ? "" : `${score} ${number.format(numberOf(this.session.self, key))}`;
  }
  private async draw(): Promise<void> {
    const turn = ++this.turn;
    const all = this.shop!.goods.filter(({ tab }) => tab === this.tab + 1);
    const pages = Math.max(1, Math.ceil(all.length / PAGE));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.turner.show(this.page, pages);
    const here = await Promise.all(all.slice(this.page * PAGE, (this.page + 1) * PAGE).map(async (good) => ({ good, seen: await see(sampleOf({ equipment: good.equipment, template: good.template, count: 1, bound: good.bound })) })));
    if (turn !== this.turn) return;
    this.goods.replaceChildren(...here.map(({ good, seen }, index) => at(this.plate(good, seen), 25 + (index % ACROSS) * 240, 105 + Math.floor(index / ACROSS) * 85, 235, 80)),
      ...(here.length === 0 ? [line("Tạm thời không có", [25, 200, 475, 20], { align: "center" })] : []));
  }
  private plate(good: PointGood, seen: Seen): HTMLElement {
    const name = line(seen.item.name, [50, 8, 113, 18]);
    name.dataset.quality = seen.item.quality;
    const picture = slot(seen.item);
    picture.ariaLabel = seen.item.name;
    return make("div", "point-good", at(hint(picture, () => explain(seen)), 10, 10), name, line(`${number.format(good.cost)} ${this.shop!.points}`, [50, 25, 113, 18]),
      press("Đổi", [165, 15, 60, 23], "main", () => this.ask(good, seen)), at(make("hr"), 5, 50, 225, 1),
      line(limitWords(good, this.taken), [5, 56, 225, 18], { align: "center", color: leftOf(good, this.taken) > 0 ? "#ffff00" : "#ff5a5a" }));
  }
  private ask(good: PointGood, seen: Seen): void {
    const left = leftOf(good, this.taken);
    if (left <= 0) return this.tell("Lượng đổi đã đạt mức giới hạn");
    const sure = (count: number): void => askBox(this.ui, this.shop!.name, `Xác nhận dùng ${number.format(good.cost * count)} ${this.shop!.points} đổi ${count} ${seen.item.name}?`, "Đổi", () =>
      void attempt(this.session, this.tell, this.take(good, count), "Chưa đổi được."));
    if (good.equipment || left === 1) return sure(1);
    askNumber(this.box!, seen.item, { buy: (count) => (count > left ? this.tell(`Chỉ còn đổi được ${left} món này.`) : sure(count)) });
  }
  private async take(good: PointGood, count: number): Promise<void> {
    if (numberOf(this.session.self, this.shop!.key) < good.cost * count) throw new Error(`Không đủ ${this.shop!.points}.`);
    this.taken = await exchange(this.session, good, count, this.taken);
    if (this.box) await this.draw();
  }
}
