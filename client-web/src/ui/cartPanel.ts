/** The cart in the places of the original. */
import "./cartPanel.css";
import { costOfLine, orderOf, totalOf, whyNotInCart, type InCart } from "../game/cart.ts";
import type { Session } from "../game/session.ts";
import type { LivePrices } from "../game/livePrices.ts";
import type { Good } from "../game/shop.ts";
import { askBox, attempt, showBox } from "./ask.ts";
import { number, tipNames } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { line, link, press } from "./exact.ts";
import { slot } from "./frame.ts";
import { Grid, type GridRow, type Head } from "./grid.ts";
import type { Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";

interface Line extends InCart { readonly seen: Seen }
const LINES = 8;
const HEADS: readonly Head[] = [["", 35], ["Tên vật phẩm", 110], ["Loại", 65], ["Đơn giá", 60], ["Số lượng", 60], ["Tổng giá", 70], ["Xóa", 60]];
const TITLE = "Nhắc nhở";
/** Goods paid with bound gold do not count for the event of the full cart. */
const BOUND = "Dùng kim phiếu để mua hàng sẽ không được tham gia sự kiện mua hàng đầy xe, xác nhận mua?";

export class CartPanel {
  private box: HTMLElement | undefined;
  private cart: readonly Line[] = [];
  private page = 0;
  private readonly grid = new Grid("Xe hàng", [20, 50, 460, 248], HEADS);
  private readonly sums = make("div");
  private readonly turner = pager((step) => { this.page += step; this.draw(); });
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly live: LivePrices) {}

  add(good: Good, seen: Seen, count: number): void {
    const problem = whyNotInCart(this.cart, good);
    if (problem) return showBox(this.ui, TITLE, problem);
    this.cart = [...this.cart, { good, seen, count }];
    this.tell(`Đã bỏ ${seen.item.name} vào xe hàng.`);
    this.draw();
  }
  toggle(): void {
    if (this.box) return this.close();
    this.box = originalWindow("Xe hàng", { width: 500, height: 390 }, () => this.close(), at(make("div", "well"), 10, 40, 480, 310),
      this.grid.element, this.sums, at(this.turner.view, 330, 294), press("Mua", [170, 355, 60, 25], "main", () => this.buy(), 14), press("Hủy", [270, 355, 60, 25], "main", () => this.close(), 14));
    this.box.classList.add("cart");
    showWindow(this.ui, this.box);
    this.draw();
  }
  close(): void { dropWindow(this.box); this.box = undefined; }

  private draw(): void {
    if (!this.box) return;
    const pages = Math.max(1, Math.ceil(this.cart.length / LINES));
    this.page = Math.min(this.page, pages - 1);
    this.turner.show(this.page, pages);
    this.sums.replaceChildren(line(String(this.cart.length), [20, 298, 40, 20], { align: "right" }), line("món hàng", [60, 298, 60, 20]), line("Tổng giá:", [134, 298, 55, 20]), at(make("i", `coin ${this.session.pay.gold}`), 188, 300), line(number.format(totalOf(this.cart)), [210, 298, 110, 20]), line("Sự kiện khuyến mãi đợt này: Tạm thời không có", [20, 320, 300, 20]));
    tipNames().then(({ types }) => {
      this.grid.fill(this.cart.slice(this.page * LINES, (this.page + 1) * LINES).map((one) => this.rowOf(one, types[one.seen.row[7]] ?? "")));
    }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private rowOf(one: Line, type: string): GridRow {
    const { good, seen, count } = one;
    const away = link("Xóa", [0, 0, 40, 20], () => { this.cart = this.cart.filter((other) => other.good !== good); this.draw(); }, { color: "#ff0000" });
    away.style.position = "static";
    return { id: String(good[0]), cells: [slot(seen.item), seen.item.name, type, number.format(costOfLine(one) / count), String(count), number.format(costOfLine(one)), away] };
  }
  private buy(): void {
    if (this.cart.length === 0) return this.tell("Xe hàng đang trống.");
    const total = totalOf(this.cart);
    const ask = (): void => askBox(this.ui, TITLE, `Bạn cần trả tổng cộng ${total} vàng, xác nhận mua?`, () => { void attempt(this.session, this.tell, this.send(total), "Chưa mua được xe hàng này."); });
    if (this.session.pay.gold === "goldBind") askBox(this.ui, TITLE, BOUND, ask);
    else ask();
  }
  /** After a refusal the prices may be others: the cart shows them again. */
  private renew(): void {
    this.live.forget();
    this.live.of(this.cart.map(({ good }) => good)).then((goods) => {
      const now = new Map(goods.map((good) => [good[0], good]));
      this.cart = this.cart.flatMap((one) => { const good = now.get(one.good[0]); return good ? [{ ...one, good }] : []; });
      this.draw();
    }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async send(total: number): Promise<void> {
    const { session } = this;
    if (Number(session.self[session.pay.gold] ?? 0) < total) throw new Error("Không đủ tiền để mua cả xe hàng.");
    const { success, message } = await session.ask("buySystemItemMulti", orderOf(this.cart, (id) => this.live.shown(id))).catch((error: unknown) => { this.renew(); throw error; });
    if (success !== true) throw new Error(message ? String(message) : "Chưa mua được xe hàng này. Hãy xem lại số tiền và chỗ trống trong túi đồ.");
    this.cart = [];
    this.close();
  }
}
