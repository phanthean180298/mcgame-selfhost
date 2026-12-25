/** The cart in the places of the original. */
import "./cartPanel.css";
import { costOfLine, orderOf, totalOf, whyNotInCart, type InCart } from "../game/cart.ts";
import type { Session } from "../game/session.ts";
import type { LivePrices } from "../game/livePrices.ts";
import type { Good } from "../game/shop.ts";
import { askBox, attempt } from "./ask.ts";
import { number, tipNames } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { line, press } from "./exact.ts";
import { slot } from "./frame.ts";
import type { Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";

interface Line extends InCart { readonly seen: Seen }
const LINES = 8;
const [FIRST, STEP] = [68, 28];
/** Left and width of every column. */
const COLUMNS = [["", 20, 35], ["Tên vật phẩm", 55, 110], ["Loại", 165, 65], ["Đơn giá", 230, 60], ["Số lượng", 290, 60], ["Tổng giá", 350, 70], ["Xóa", 420, 60]] as const;

export class CartPanel {
  private box: HTMLElement | undefined;
  private cart: readonly Line[] = [];
  private page = 0;
  private readonly lines = make("div", "cart-lines");
  private readonly sums = make("div");
  private readonly turner = pager((step) => { this.page += step; this.draw(); });
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly live: LivePrices) {}

  add(good: Good, seen: Seen, count: number): void {
    const problem = whyNotInCart(this.cart, good);
    if (problem) return this.tell(problem);
    this.cart = [...this.cart, { good, seen, count }];
    this.tell(`Đã bỏ ${seen.item.name} vào xe hàng.`);
    this.draw();
  }
  toggle(): void {
    if (this.box) return this.close();
    this.box = originalWindow("Xe hàng", { width: 500, height: 390 }, () => this.close(), at(make("div", "well"), 10, 40, 480, 310),
      at(make("div", "cart-head"), 20, 50, 460, 18), ...COLUMNS.map(([name, left, width]) => line(name, [left, 49, width, 18], { color: "#fbca45", align: "center" })),
      this.lines, this.sums, at(this.turner.view, 330, 294), press("Mua", [170, 355, 60, 25], "main", () => this.buy(), 14), press("Hủy", [270, 355, 60, 25], "main", () => this.close(), 14));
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
      this.lines.replaceChildren(...this.cart.slice(this.page * LINES, (this.page + 1) * LINES).flatMap((one, index) => this.lineOf(one, FIRST + index * STEP, types[one.seen.row[7]] ?? "")));
    }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private lineOf(one: Line, top: number, type: string): readonly HTMLElement[] {
    const { good, seen, count } = one;
    const words = ["", seen.item.name, type, number.format(costOfLine(one) / count), String(count), number.format(costOfLine(one))];
    const cells = words.map((text, column) => line(text, [COLUMNS[column]![1], top + 5, COLUMNS[column]![2], 18], { align: "center" })).slice(1);
    cells[0]!.dataset.quality = seen.item.quality;
    return [at(slot(seen.item), 24, top, 27, 27), ...cells, press("Xóa", [430, top + 4, 40, 20], "plain", () => { this.cart = this.cart.filter((other) => other.good !== good); this.draw(); }, 11)];
  }
  private buy(): void {
    if (this.cart.length === 0) return this.tell("Xe hàng đang trống.");
    const total = totalOf(this.cart);
    const isBound = this.session.pay.gold === "goldBind";
    const words = `Bạn cần trả tổng cộng ${number.format(total)} ${isBound ? "K.phiếu" : "Vàng"}, xác nhận mua?${isBound ? " Mua bằng K.phiếu thì vật phẩm bị khóa và không được tính vào sự kiện mua hàng đầy xe." : ""}`;
    askBox(this.ui, "Nhắc nhở", words, "Mua", () => { void attempt(this.session, this.tell, this.send(total), "Chưa mua được xe hàng này."); });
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
