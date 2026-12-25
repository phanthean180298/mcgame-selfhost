/** "Lợi ích" of "Cách chơi" in the places of the original (GameIntroPanel, page 9): gifts for signing in, gift codes and the lists of the gold events. The server keeps no gifts of the day, no feasts and no gold events, so those places stay empty and say so. */
import type { Session } from "../game/session.ts";
import { make } from "./dom.ts";
import { line, press, type Spot } from "./exact.ts";
import { slot } from "./frame.ts";
import { at } from "./original.ts";
import { table } from "./tables.ts";

const PAGES = ["Thưởng đăng nhập", "Thưởng hệ thống", "Sự kiện nạp", "Sự kiện xe hàng", "Tích Lũy Tiêu Hao", "Giai đoạn tiêu phí"] as const;
const COLUMNS: readonly (readonly string[])[] = [[], [], ["Điểm đổi (vàng)", "Phần thưởng nạp", "Thuộc tính khóa", "Vật phẩm thưởng", "Thời hạn"], ["Xe hàng thỏa điều kiện", "Thuộc tính khóa", "Vật phẩm thưởng", "Thời hạn"], ["Tích lũy tiêu hao (vàng)", "Vật phẩm thưởng"], ["Tích lũy tiêu hao (vàng)", "Vật phẩm thưởng"]];
const NONE = "Hiện chưa có sự kiện này.";
const CODE_LENGTH = 40;

export class PlayGains {
  private page = 0;
  private readonly code = Object.assign(make("input", "field"), { type: "text", maxLength: CODE_LENGTH, ariaLabel: "Mã nhận thưởng", autocomplete: "off" });
  constructor(private readonly session: Session, private readonly tell: (words: string) => void, private readonly show: (inside: readonly HTMLElement[]) => void) {
    this.code.addEventListener("keydown", (event) => { event.stopPropagation(); if (event.key === "Enter") this.use(); });
  }
  draw(): void {
    const names = make("div", "play-pets", ...PAGES.map((name, index) => {
      const leaf = Object.assign(make("button", "leaf", name), { type: "button" });
      if (index === this.page) leaf.ariaCurrent = "true";
      leaf.addEventListener("click", () => { this.page = index; this.draw(); });
      return leaf;
    }));
    const inside = this.page === 0 ? this.daily() : this.page === 1 ? this.codes() : [at(make("div", "well scroll", table(COLUMNS[this.page]!, []), make("p", "soft empty", NONE)), 150, 85, 470, 325)];
    this.show([at(make("div", "well"), 10, 65, 630, 365), at(names, 14, 75, 113, 345), at(make("i", "play-rule"), 130, 70, 1, 355), ...inside]);
  }
  /** The answer comes as a red line of the server. */
  private use(): void {
    const code = this.code.value.trim();
    if (!code) return this.tell("Hãy nhập mã nhận thưởng.");
    this.session.sendOnly("uc", code);
    this.code.value = "";
  }
  private gift(name: string, words: string, act: string, [left, top]: readonly [number, number], about: Spot): readonly HTMLElement[] {
    const take = press(act, [left - 9, top + 40, 50, 23], "main", () => undefined);
    take.disabled = true;
    return [line(name, [left - 32, top - 27, 98, 19], { align: "center", color: "#ffe45c" }), at(slot(undefined), left, top, 34, 34), take, at(make("p", "well play-words", words), ...about)];
  }
  private daily(): readonly HTMLElement[] {
    return [...this.gift("Quà mỗi ngày", "Hôm nay chưa có quà.", "Nhận", [196, 109], [267, 105, 105, 64]), ...this.gift("Vật phẩm sale", "Hôm nay chưa có vật phẩm giảm giá.", "Mua", [407, 109], [455, 105, 127, 64]),
      ...this.gift("Quà đ.nhập l.tục", "Quà đăng nhập liên tục chưa mở. Bạn nhận quà điểm danh ở nút Báo danh.", "Mua", [196, 226], [267, 218, 314, 60]), ...this.gift("Nhận quà lễ tết", "Hôm nay không phải ngày lễ tết.", "Nhận", [196, 337], [267, 329, 314, 50])];
  }
  private codes(): readonly HTMLElement[] {
    return [at(make("p", "well play-words", "Nhận mã kích hoạt (Điền mã nhận thưởng của sự kiện hoặc thẻ người chơi mới sẽ nhận được phần thưởng tương ứng)"), 185, 99, 170, 92), at(this.code, 372, 144, 145, 24), press("Nhận", [526, 144, 58, 23], "main", () => this.use()),
      at(make("p", "well play-words", "Quà hệ thống và đền bù được gửi thẳng vào thư của bạn."), 185, 208, 399, 50)];
  }
}
