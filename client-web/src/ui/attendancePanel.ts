/** Daily attendance in the places of the original: the calendar at the left, the gifts at the right, the rules on a second tab. */
import "./attendancePanel.css";
import * as attendance from "../game/attendance.ts";
import type { Attendance, Gift } from "../game/attendance.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { button, slot } from "./frame.ts";
import { see } from "./itemView.ts";
import { dropWindow, originalWindow, showWindow } from "./original.ts";
import { isUpright, tabRow } from "./tables.ts";

const RULES = [
  "Mỗi ngày báo danh sẽ nhận phần thưởng tương ứng.",
  "Khi báo danh đầy đủ, báo danh vào Ngày Vui Vẻ (màu vàng) sẽ nhận ngẫu nhiên 1 phần thưởng trong danh sách.",
  "Khi báo danh đầy đủ, đến Ngày Cảm Ơn (màu hồng) sẽ nhận được vàng theo mốc của tuần. Nhận trước 24:00 cùng ngày.",
  "Mỗi ngày báo danh hoặc ký bù sẽ tăng 5% tỉ lệ Bạo kích. Khi phát sinh Bạo kích sẽ được nhận thưởng ngẫu nhiên thêm, sau đó tỉ lệ trở về 0.",
  "Ký bù tính từ ngày chưa báo danh sớm nhất trong tháng, chỉ nhận phần thưởng mỗi ngày và phần thưởng Bạo kích.",
  "Dùng Vcoin để tăng tỉ lệ Bạo kích, tăng 5% mỗi lần. K.phiếu được trừ trước, sau đó mới đến Vcoin.",
];

export class AttendancePanel {
  private box: HTMLElement | undefined;
  private all: Attendance | undefined;
  private spent = 0;
  private isBusy = false;
  private turn = 0;
  private readonly body = make("div", "attendance-body");
  private readonly total = make("p", "attendance-spent");

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.listen("setBtnsDailySignInAct", (data) => this.learn({ signed: attendance.signedOf(data) }));
    session.listen("updateDailySignInActCrit", (chance) => { if (this.all) this.learn({ signed: { ...this.all.signed, chance: Number(chance) } }); });
    session.listen("oninitDailySignInActConsumeLimit", (spent) => { this.spent = Number(spent); this.drawTotal(); });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), "Chưa mở được bảng báo danh.");
  }
  private async open(): Promise<void> {
    const all = await attendance.readAttendance(this.session);
    if (this.box) return;
    this.all = all;
    const rules = make("div", "well attendance-rules scroll");
    rules.hidden = true;
    const tabs = tabRow("Báo danh", [{ name: "Ký Tên" }, { name: "Quy tắc" }], (index) => { this.body.hidden = this.total.hidden = index !== 0; rules.hidden = index === 0; });
    this.body.hidden = this.total.hidden = false;
    this.box = originalWindow("Báo Danh Nhận Quà", isUpright() ? { width: 350, height: 640 } : { width: 710, height: 470 }, () => this.close(), tabs, this.total, this.body, rules);
    this.box.classList.add("attendance");
    this.drawTotal();
    void this.draw();
    void this.drawRules(rules, all.gifts.extra);
    showWindow(this.ui, this.box);
    void this.session.ask("initDailySignInActConsumeLimit").catch(() => undefined);
  }
  private close(): void { dropWindow(this.box); this.box = undefined; }
  private learn(news: Partial<Attendance>): void {
    if (!this.all) return;
    this.all = { ...this.all, ...news };
    void this.draw();
  }
  private async act(call: string, failed: string): Promise<void> {
    if (this.isBusy) return;
    if (numberOf(this.session.self, "level") < attendance.LEAST_LEVEL) return this.tell("Cần đạt cấp 50 trở lên để tham gia.");
    this.isBusy = true;
    await attempt(this.session, this.tell, this.session.ask(call), failed);
    this.isBusy = false;
  }

  private drawTotal(): void { this.total.textContent = `Vàng đã tiêu trong sự kiện tháng này: ${number.format(this.spent)}`; }
  private async gifts(all: readonly Gift[]): Promise<HTMLElement> {
    const seen = await Promise.all(all.map(({ item, count }) => see({ id: 0, equipment: false, template: item, place: 0, count, color: 0, stars: 0, prefix: 0, bound: true, bonuses: [] })));
    return make("div", "attendance-gifts", ...(seen.length > 0 ? seen.map(({ item }) => slot(item)) : [make("p", "soft", "Hiện chưa có phần thưởng.")]));
  }
  private async draw(): Promise<void> {
    const { all } = this;
    if (!this.box || !all) return;
    const turn = ++this.turn;
    const [daily, surprise] = await Promise.all([this.gifts(all.gifts.daily), this.gifts(all.gifts.surprise)]);
    if (turn === this.turn) this.body.replaceChildren(this.calendar(all), this.deeds(all), this.awards(all, daily, surprise));
  }
  private calendar(all: Attendance): HTMLElement {
    const days = attendance.daysOf(all).map(({ day, column, kind, isSigned, isToday }) => {
      const cell = make("li", `${kind}${isSigned ? " signed" : ""}${isToday ? " today" : ""}`.trim(), String(day));
      cell.style.gridColumn = String(column + 1);
      cell.ariaLabel = `Ngày ${day}${isSigned ? ", đã báo danh" : ""}`;
      if (isToday) cell.ariaCurrent = "date";
      return cell;
    });
    const names = make("div", "attendance-week", ...attendance.WEEKDAYS.map((name) => make("span", "", name)));
    return make("section", "attendance-board", make("h3", "", `Tháng ${all.month} năm ${all.year}`), make("div", "attendance-paper", names, make("ol", "", ...days)));
  }
  private deeds(all: Attendance): HTMLElement {
    const { chance } = all.signed;
    const more = button("Tăng tỉ lệ", "main", () => {
      if (chance >= attendance.FULL_CHANCE) return this.tell("Tỉ lệ Bạo kích đạt 100%.");
      askBox(this.ui, "Tăng tỉ lệ Bạo kích", `Khi phát sinh Bạo kích, ngẫu nhiên nhận thêm 1 phần thưởng. Dùng ${all.chancePrice} vàng để tăng 5% tỉ lệ?`, "Đồng ý", () => void this.act("dailySignInUpActCrit", "Chưa tăng được tỉ lệ."));
    });
    const late = button("Ký bù", "main", () => {
      const [day] = attendance.missedDays(all);
      if (day === undefined) return this.tell("Số ngày ký tên tháng này đã hết.");
      askBox(this.ui, "Ký bù", `Xác nhận dùng ${all.latePrice} vàng để ký bù ngày ${day}/${all.month}?`, "Đồng ý", () => void this.act("dailySignInActRetroactive", "Chưa ký bù được."));
    });
    return make("div", "attendance-deeds", ...(all.sellsChance ? [make("span", "", `Tỉ lệ Bạo: ${chance}%`), more] : []), late);
  }
  private awards(all: Attendance, daily: HTMLElement, surprise: HTMLElement): HTMLElement {
    const lucky = attendance.WEEKDAYS[all.luckyDay]!;
    const take = button("Nhận", "main", () => void this.act("dailySignInActGetAward", "Chưa nhận được thưởng."));
    take.disabled = !attendance.canTakeAward(all);
    const sign = button(all.signed.days.has(all.today) ? "Đã báo danh" : "Báo danh", "main", () => void this.act("dailySignInActDoSignin", "Chưa báo danh được."));
    sign.classList.add("attendance-sign");
    sign.disabled = all.signed.days.has(all.today);
    const offer = all.gold > 0 ? `tuần này tiêu đủ ${number.format(all.need)} vàng trong sự kiện nhận ${number.format(all.gold)} Vcoin.` : "tháng này chưa có mốc thưởng.";
    return make("section", "well attendance-awards",
      make("div", "attendance-daily", make("p", "", "1. Mỗi ngày báo danh nhận thưởng"), daily),
      make("p", "", `2. ${attendance.WEEKDAYS[all.surpriseDay]} (ngày vui vẻ): ngẫu nhiên nhận 1 phần thưởng sau`), surprise,
      make("p", "", `3. ${lucky} (ngày cảm ơn): ${offer}`), take,
      make("p", "", "4. Khi phát sinh Bạo kích, phần thưởng nhận sẽ tăng."), sign);
  }
  private async drawRules(rules: HTMLElement, extra: readonly Gift[]): Promise<void> {
    rules.replaceChildren(make("ol", "", ...RULES.map((words) => make("li", "", words))), make("h3", "", "Phần thưởng Bạo kích"), await this.gifts(extra));
  }
}
