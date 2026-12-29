/** "Sự kiện Kinh Hỷ" in the places of the original (JXHD): what else is on, and the way there. The server names more events than it runs, so only those that open here are listed. It gives no dates and no pictures of prizes. */
import type { Session } from "../game/session.ts";
import { numberOf } from "../game/hero.ts";
import { attempt } from "./ask.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

export interface Doors { readonly shop: () => void; readonly arena: () => void; readonly event: (id: number, name: string) => void }
interface Treat { readonly key: string; readonly level: number; readonly name: string; readonly words: string; readonly prize: string; readonly open: (doors: Doors) => void }
const event = (id: number, name: string) => (doors: Doors): void => doors.event(id, name);
const TREATS: readonly Treat[] = [
  { key: "xcds", level: 50, name: "Đại tiêu trừ", words: "Loại bỏ các khối để giành điểm sự kiện, đổi quà phong phú và cạnh tranh giải thưởng xếp hạng!", prize: "Điểm sự kiện, dùng để đổi quà.", open: event(79, "Đại tiêu trừ") },
  { key: "mczd", level: 35, name: "Đấu pet", words: "Thuần thú thần mạnh mẽ, sắp xếp chiến lược đội hình, đánh bại đối thủ và trở thành bậc thầy đấu trí!", prize: "Quà theo hạng ở sàn đấu.", open: (doors) => doors.arena() },
  { key: "SystemShopDiscount", level: 0, name: "Giảm giá shop", words: "Nhiều vật phẩm được chọn bán giảm giá tại cửa hàng, hãy nhanh ghé xem!", prize: "Bán giảm giá nhiều vật phẩm", open: (doors) => doors.shop() },
  { key: "ComboShop", level: 0, name: "Sao lấp lánh", words: "Mua combo quà tặng phổ biến với giá siêu ưu đãi, hãy nhanh chọn gói combo yêu thích nhé!", prize: "Các gói quà của Sao Lấp Lánh.", open: event(12, "Sao Lấp Lánh") },
  { key: "VipShop", level: 0, name: "Shop kim cương", words: "Nhiều gói quà giới hạn thời gian, sản phẩm siêu giá trị với ưu đãi đặc biệt!", prize: "Vật phẩm giảm giá cho VIP.", open: event(19, "Shop VIP") },
  { key: "Dailysignin", level: 0, name: "Điểm danh nhận quà", words: "Đăng nhập mỗi ngày nhận thưởng lớn!", prize: "Quà của từng ngày điểm danh.", open: event(65, "Báo danh") },
];

export class TreatPanel {
  private box: HTMLElement | undefined;
  private treats: readonly Treat[] = [];
  private chosen: Treat | undefined;
  private readonly body = make("div");
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly doors: Doors, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.session.ask("getJXHDList").then((all) => {
      if (this.box) return;
      this.treats = TREATS.filter(({ key, level }) => all[key] !== undefined && numberOf(this.session.self, "level") >= level);
      this.chosen = this.treats[0];
      this.box = originalWindow("Sự kiện Kinh Hỷ", { width: 689, height: 474 }, () => this.close(), at(this.body, 0, 0));
      this.draw();
      showWindow(this.ui, this.box);
    }), "Chưa tải được sự kiện.");
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
  private draw(): void {
    const { chosen } = this;
    const list = make("div", "play-pets", ...this.treats.map((treat) => {
      const leaf = Object.assign(make("button", "leaf", treat.name), { type: "button" });
      if (treat === chosen) leaf.ariaCurrent = "true";
      leaf.addEventListener("click", () => { this.chosen = treat; this.draw(); });
      return leaf;
    }));
    this.body.replaceChildren(at(make("div", "well"), 11, 42, 178, 416), at(list, 15, 49, 170, 400), at(make("div", "well"), 192, 42, 486, 416), ...(chosen ? [line(chosen.name, [210, 62, 450, 30], { size: 20, align: "center", color: "#ffdf71" }),
      line("Đang mở", [220, 109, 300, 20], { color: "#7dff7a" }), line("Giới thiệu", [220, 137, 200, 20], { size: 13, color: "#ffdf71" }), at(make("p", "play-words", chosen.words), 230, 157, 418, 46),
      line("Phần thưởng", [220, 206, 200, 20], { size: 13, color: "#ffdf71" }), at(make("p", "play-words", chosen.prize), 230, 228, 418, 158), press("Đến ngay", [374, 402, 121, 34], "plain", () => chosen.open(this.doors))] : [line("Hiện chưa có sự kiện.", [210, 220, 450, 20], { align: "center" })]));
  }
}
