/** "Lợi ích" of "Cách chơi" in the places of the original (GameIntroPanel, page 9): gifts for signing in, gift codes and the lists of the gold events. The server keeps no gifts of the day, no feasts and no gold events, so those places stay empty as in the original on a day without them. */
import type { Session } from "../game/session.ts";
import { make } from "./dom.ts";
import { line, press, type Spot } from "./exact.ts";
import { slot } from "./frame.ts";
import { Grid, type Head } from "./grid.ts";
import { at } from "./original.ts";

const PAGES = ["Thưởng đăng nhập", "Thưởng hệ thống", "Sự kiện nạp", "Sự kiện xe hàng", "Tích Lũy Tiêu Hao", "Giai đoạn tiêu phí"] as const;
const NONE = "Hiện chưa có sự kiện này.";
const CODE_LENGTH = 40;
const [AQUA, RED] = ["#1deefb", "#ff0000"];
/** After so many days in a row the original sells something for less, later every month. */
const GIFT_DAYS = [8, 18, 28, 48, 68, 88, 108, 128, 158, 188, 218, 258, 308, 358, 408];
const MONTH = 30;
const waitFor = (days: number): number => {
  const next = GIFT_DAYS.find((day) => day > days);
  const last = GIFT_DAYS.at(-1)!;
  return next === undefined ? MONTH - ((days - last) % MONTH) : next - days;
};
const [HEAD, TALL_HEAD] = [18, 26];
const PAID: readonly Head[] = [["Điểm đổi (vàng)", 122], ["Phần thưởng nạp", 111], ["Thuộc tính khóa", 88], ["Vật phẩm thưởng", 89], ["Thời hạn", 44]];
const CART: readonly Head[] = [["Xe hàng thỏa điều kiện (vàng)", 134], ["Thuộc tính khóa", 133], ["Vật phẩm thưởng", 134], ["Thời hạn", 53]];
const SPENT = "Tích lũy tiêu hao (vàng)";

export class PlayGains {
  private page = 0;
  private days = 0;
  private readonly code = Object.assign(make("input"), { type: "text", maxLength: CODE_LENGTH, ariaLabel: "Mã nhận thưởng", autocomplete: "off" } as const);
  constructor(private readonly session: Session, private readonly tell: (words: string) => void, private readonly show: (inside: readonly HTMLElement[]) => void) {
    this.code.addEventListener("keydown", (event) => { event.stopPropagation(); if (event.key === "Enter") this.use(); });
  }
  draw(): void {
    this.put();
    this.session.ask("getTodayAward").then(({ contiLoginDay }) => {
      const [days] = Array.isArray(contiLoginDay) ? contiLoginDay as readonly unknown[] : [];
      this.days = Number(days) || 0;
      if (this.page === 0) this.put();
    }).catch((error: unknown) => console.warn("The days in a row could not be read.", error));
  }
  private put(): void {
    const names = make("div", "play-names", ...PAGES.map((name, index) => {
      const leaf = Object.assign(make("button", "", name), { type: "button" } as const);
      if (index === this.page) leaf.ariaCurrent = "true";
      leaf.addEventListener("click", () => { this.page = index; this.put(); });
      return leaf;
    }));
    const inside = [() => this.daily(), () => this.codes(), () => this.paid(), () => this.cart(), () => this.spent(), () => this.stages()][this.page]!();
    this.show([at(names, 14, 75, 113, 345), at(make("i", "play-rule"), 130, 70, 1, 355), ...inside]);
  }
  /** The answer comes as a red line of the server. */
  private use(): void {
    const code = this.code.value.trim();
    if (!code) return this.tell("Hãy nhập mã nhận thưởng.");
    this.session.sendOnly("uc", code);
    this.code.value = "";
  }
  private gift(name: string, words: string, act: string, [left, top]: readonly [number, number], about: Spot): readonly HTMLElement[] {
    const take = press(act, [left - 9, top + 40, 50, 23], "plain", () => undefined);
    take.disabled = true;
    return [line(name, [left - 21, top - 27, 90, 19]), at(slot(undefined), left, top, 34, 34), take, at(make("div", "well", make("p", "scroll play-words middle", words)), ...about)];
  }
  private daily(): readonly HTMLElement[] {
    const feasts = Object.assign(make("button", "play-link", "Tất cả Lễ tết"), { type: "button" } as const);
    feasts.addEventListener("click", () => this.tell(NONE));
    return [
      ...this.gift("Quà mỗi ngày", "Mỗi ngày online sẽ nhận được ngay", "Nhận", [196, 109], [267, 111, 105, 60]),
      ...this.gift("Vật phẩm sale", "Hôm nay có thể mua vật phẩm này với giá được giảm còn 70%, số lượng là 1 (vật phẩm khóa)", "Mua", [407, 109], [455, 111, 127, 60]),
      ...this.gift("Quà đ.nhập l.tục", "Vào các ngày thứ 8,18,28,48,68,88,108,128,158,188,218, sau khi liên tục đăng nhập thì sẽ có thể mua được vật phẩm ở bên trái với giá chiết khấu, số lượng là 1 (vật phẩm khóa)", "Mua", [196, 226], [267, 222, 314, 80]),
      line(`Đã liên tục vào ${this.days} ngày`, [273, 196, 132, 18], { align: "center", color: AQUA }), line(`Cần liên tục vào thêm ${waitFor(this.days)} ngày`, [409, 196, 185, 18], { align: "center", color: AQUA }),
      ...this.gift("Nhận quà lễ tết", "", "Nhận", [196, 337], [267, 323, 314, 65]), line("Hôm nay không phải lễ.", [275, 304, 152, 20]), at(feasts, 435, 303, 154, 20),
      line("Vào mỗi ngày Lễ tết sẽ nhận được 1 phần quà", [275, 390, 314, 20], { align: "center", color: AQUA }),
    ];
  }
  private codes(): readonly HTMLElement[] {
    const about = (words: string, top: number): HTMLElement => at(make("div", "area", make("p", "scroll play-words", words)), 185, top, 150, 85);
    return [
      about("Nhận mã kích hoạt (Điền mã nhận thưởng của sự kiện hoặc thẻ người chơi mới sẽ nhận được phần thưởng tương ứng)", 99), at(this.code, 377, 147, 135, 20), press("Nhận", [526, 144, 58, 23], "plain", () => this.use()),
      about("Nhận túi quà trang chủ (Vui lòng nhấn vào đây để nhận túi quà trang chủ và túi quà VIP)", 208), at(slot(undefined), 430, 242, 34, 34), press("Nhận", [526, 247, 58, 23], "plain", () => this.tell("Hiện chưa có túi quà trang chủ nào.")),
      about("Nhận túi quà hệ thống (Vui lòng nhấn vào đây để nhận phần thường và đền bù hệ thống, mỗi phút chỉ có thể nhận 1 lần)", 311), at(slot(undefined), 430, 353, 34, 34), press("Nhận", [526, 358, 58, 23], "plain", () => this.tell("Quà hệ thống và đền bù được gửi thẳng vào thư của bạn.")),
    ];
  }
  private grid(heads: readonly Head[], spot: Spot, head = HEAD): HTMLElement {
    const { element } = new Grid(PAGES[this.page]!, spot, heads);
    element.classList.toggle("tall-head", head === TALL_HEAD);
    return element;
  }
  private link(words: string, spot: Spot): HTMLElement {
    const link = Object.assign(make("button", "play-link", words), { type: "button" } as const);
    link.style.color = RED!;
    link.addEventListener("click", () => this.tell(NONE));
    return at(link, ...spot);
  }
  private act(words: string, spot: Spot): HTMLElement { return press(words, spot, "pay", () => this.tell(NONE)); }
  private paid(): readonly HTMLElement[] {
    return [at(make("div", "area"), 150, 85, 470, 300), this.grid(PAID, [158, 93, 454, 284]), this.link("Cách nạp tiền", [482, 353, 103, 22]), line("Thời gian sự kiện được thông báo trên trang chủ！", [194, 390, 188, 20], { color: AQUA }),
      this.act("Loại A", [385, 388, 40, 22]), this.act("Loại B", [433, 388, 40, 22]), this.act("Đổi ngay", [556, 388, 64, 22])];
  }
  private cart(): readonly HTMLElement[] {
    return [at(make("div", "area"), 150, 85, 470, 310), this.grid(CART, [158, 93, 454, 270]), this.act("Loại A", [314, 369, 40, 22]), this.act("Loại B", [370, 369, 40, 22]), this.act("Xe hàng", [429, 369, 60, 22]), this.link("Cách mua hàng", [490, 369, 113, 22]),
      line("Thời gian sự kiện được thông báo trên trang chủ！", [194, 397, 276, 20], { color: AQUA })];
  }
  private spent(): readonly HTMLElement[] {
    return [at(make("div", "area"), 150, 85, 470, 325), this.grid([[SPENT, 145], ["Vật phẩm thưởng", 309]], [158, 93, 454, 205], TALL_HEAD), at(make("div", "area"), 196, 305, 350, 60), press("Nhận", [310, 370, 50, 19], "plain", () => this.tell(NONE))];
  }
  private stages(): readonly HTMLElement[] {
    return [at(make("div", "area"), 150, 105, 470, 305), this.grid([[SPENT, 141], ["Vật phẩm thưởng", 239]], [158, 113, 380, 173], TALL_HEAD), at(make("div", "area"), 196, 325, 350, 60), press("Nhận", [310, 387, 50, 19], "plain", () => this.tell(NONE))];
  }
}
