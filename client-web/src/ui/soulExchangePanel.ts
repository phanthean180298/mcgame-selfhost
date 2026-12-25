/** Gems for shards, in the places of the original (SoulExchangePanel). */
import { numberOf } from "../game/hero.ts";
import { exchange } from "../game/soulOracle.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { number, soulData } from "./data.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { colourOf, gemTip } from "./gemView.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const [CREAM, ROW] = ["#fffafa", 30];

export class SoulExchangePanel {
  private box: HTMLElement | undefined;
  private readonly own = line("", [170, 40, 160, 18], { color: CREAM, align: "right" });
  private readonly list = make("div", "scroll soul-offers");
  private readonly redraw = (): void => { this.own.textContent = `Mảnh Vỡ Mệnh Hồn: ${number.format(numberOf(this.session.self, "soulChip"))}`; };
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  open(): void {
    this.close();
    this.box = originalWindow("Đổi Mệnh Hồn", { width: 355, height: 425 }, () => this.close(), line("Mô tả chi tiết", [65, 40, 100, 18], { color: CREAM }), this.own, at(make("div", "well"), 10, 60, 335, 350), at(this.list, 14, 65, 327, 340));
    this.box.classList.add("souls");
    this.session.selfChanged.add(this.redraw);
    this.redraw();
    showWindow(this.ui, this.box);
    void attempt(this.session, this.tell, this.fill(), "Chưa tải được danh sách đổi.");
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.session.selfChanged.delete(this.redraw);
  }
  private async fill(): Promise<void> {
    const data = await soulData();
    const offers = Object.entries(data.rows).filter(([, { shards }]) => shards > 0).sort(([, one], [, two]) => two.colour - one.colour || one.kind - two.kind);
    this.list.replaceChildren(...offers.map(([id, row]) => {
      const buy = hint(press("Đổi", [262, 4, 50, 22], "pay", () => { buy.disabled = true; void attempt(this.session, this.tell, exchange(this.session, Number(id)).then(() => this.tell(`Nhận 1 Mệnh Hồn: ${row.name}`)), "Chưa đổi được.").finally(() => { buy.disabled = false; }); }), `Đổi cần ${row.shards} Mảnh Vỡ Mệnh Hồn`);
      const name = hint(line(row.name, [4, 6, 78, 18], { color: colourOf(row) }), () => gemTip(row, Number(id), data));
      const offer = make("div", "soul-offer", name, line(row.about, [84, 6, 174, 18], { color: CREAM }), buy);
      offer.style.height = `${ROW}px`;
      return offer;
    }));
  }
}
