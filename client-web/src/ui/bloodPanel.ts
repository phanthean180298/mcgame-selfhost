/** Buys the reserves that fill life and mana up after a fight, in the places of the original (BloodAddPanel.as, 390 x 205). */
import { buyReserve, MOST, NAMES, priceOf, reserveOf, type ReserveKind } from "../game/bloodBag.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { number } from "./data.ts";
import { fill, line, press, stepper } from "./exact.ts";
import { dropWindow, originalWindow, showWindow } from "./original.ts";

const SIZE = { width: 390, height: 205 };
const ABOUT = ["Bạn cần tốn 1 lượng vàng để có thể dự trữ thuốc bổ sung HP và MP.", "Mỗi lần kết thúc trận đấu, túi cứu thương sẽ tự động hồi phục HP và MP cho bạn."] as const;

export class BloodPanel {
  private box: HTMLElement | undefined;
  private forget: () => void = () => undefined;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  open(kind: ReserveKind): void {
    this.close();
    const { session } = this;
    const room = (): number => Math.max(0, MOST - reserveOf(session.self, kind));
    const have = line("", [150, 83, 214, 20]);
    const [points, cost] = [line("0", [107, 135, 101, 18]), line("0", [289, 135, 75, 18])];
    let wanted = 0;
    const show = (): void => {
      fill(have, `${number.format(reserveOf(session.self, kind))} / ${number.format(MOST)}`, 214);
      fill(points, number.format(wanted), 101);
      fill(cost, number.format(priceOf(wanted)), 75);
    };
    const buy = (amount: number): void => {
      if (amount <= 0) return this.tell(room() === 0 ? "Vượt quá giới hạn" : "Số lượng cần lớn hơn 0");
      askBox(this.ui, "Mua Túi cứu thương", `Xác nhận tốn ${number.format(priceOf(amount))} vàng để bổ sung ${NAMES[kind]}?`, "Đồng ý", () => { this.close(); void attempt(session, this.tell, buyReserve(session, kind, amount), "Chưa mua được túi cứu thương."); });
    };
    this.box = originalWindow("Mua Túi cứu thương", SIZE, () => this.close(),
      ...ABOUT.map((words, index) => line(words, [17, 36 + index * 20, 356, 18])), line(NAMES[kind], [17, 83, 72, 20], { color: "#ffe98a" }), line("Trong kho:", [89, 83, 62, 20]), have,
      line("Điền số lượng cần phục hồi:", [17, 110, 157, 20]), stepper([174, 109, 190, 21], "Số lượng cần phục hồi", 0, room(), (value) => { wanted = value; show(); }),
      line("Bạn đã chọn mua:", [17, 135, 92, 20]), points, line("Số vàng cần:", [215, 135, 74, 20]), cost,
      press("Tăng đầy", [89, 163, 68, 22], "main", () => buy(room())), press("Một phần", [163, 163, 68, 22], "plain", () => buy(wanted)), press("Hủy", [237, 163, 68, 22], "plain", () => this.close()));
    this.box.classList.add("blood");
    session.selfChanged.add(show);
    this.forget = () => session.selfChanged.delete(show);
    show();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    this.forget();
    dropWindow(this.box);
    this.box = undefined;
  }
}
