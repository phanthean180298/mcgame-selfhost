/** Daily attendance in the places of the original: the calendar at the left, the gifts at the right, the rules on a second tab. */
import "./attendancePanel.css";
import * as attendance from "../game/attendance.ts";
import type { Attendance, Gift } from "../game/attendance.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { fill, line, lines, press, tabsAt } from "./exact.ts";
import { slot } from "./frame.ts";
import { see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { isUpright, tabRow } from "./tables.ts";

const RULES = [
  "Mỗi ngày báo danh sẽ nhận phần thưởng tương ứng.",
  "Khi báo danh đầy đủ, báo danh vào Ngày Vui Vẻ (màu vàng) sẽ nhận ngẫu nhiên 1 phần thưởng trong danh sách.",
  "Khi báo danh đầy đủ, đến Ngày Cảm Ơn (màu hồng) sẽ nhận được vàng theo mốc của tuần. Nhận trước 24:00 cùng ngày.",
  "Mỗi ngày báo danh hoặc ký bù sẽ tăng 5% tỉ lệ Bạo kích. Khi phát sinh Bạo kích sẽ được nhận thưởng ngẫu nhiên thêm, sau đó tỉ lệ trở về 0.",
  "Ký bù tính từ ngày chưa báo danh sớm nhất trong tháng, chỉ nhận phần thưởng mỗi ngày và phần thưởng Bạo kích.",
  "Dùng Vcoin để tăng tỉ lệ Bạo kích, tăng 5% mỗi lần. K.phiếu được trừ trước, sau đó mới đến Vcoin.",
];

/** Where the days stand on the paper, and the gifts of the surprise day beside it. */
const [DAY_X, DAY_Y, COLUMN, ROW] = [35, 77, 55, 40];
const GIFT = 48;
const FAINT = "#f9f900";
const two = (count: number): string => String(count).padStart(2, "0");
const picture = (name: string, left: number, top: number, width: number, height: number): HTMLElement =>
  at(Object.assign(make("img"), { src: `/art/events/${name}.png`, alt: "" }), left, top, width, height);

export class AttendancePanel {
  private box: HTMLElement | undefined;
  private all: Attendance | undefined;
  private spent = 0;
  private isBusy = false;
  private turn = 0;
  private readonly body = make("div", "attendance-body");
  private readonly total = line("", [378, 35, 300, 20], { align: "right" });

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
    this.box = originalWindow("Báo Danh Nhận Quà", isUpright() ? { width: 350, height: 700 } : { width: 710, height: 470 }, () => this.close(), tabsAt(tabs, 20, 35, [70, 70]), this.total, this.body, rules);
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

  private drawTotal(): void { fill(this.total, `Trong thời gian sự kiện số vàng đã tiêu: ${number.format(this.spent)}`, 300); }
  private async gifts(all: readonly Gift[]): Promise<readonly HTMLElement[]> {
    const seen = await Promise.all(all.map(({ item, count }) => see({ id: 0, equipment: false, template: item, place: 0, count, color: 0, stars: 0, prefix: 0, bound: true, bonuses: [] })));
    return seen.map(({ item }) => slot(item));
  }
  private async draw(): Promise<void> {
    const { all } = this;
    if (!this.box || !all) return;
    const turn = ++this.turn;
    const [daily, surprise] = await Promise.all([this.gifts(all.gifts.daily), this.gifts(all.gifts.surprise)]);
    if (turn === this.turn) this.body.replaceChildren(this.board(all), this.awards(all, daily, surprise));
  }
  private calendar(all: Attendance): HTMLElement {
    const before = new Date(all.year, all.month - 1, 1).getDay();
    const days = attendance.daysOf(all).map(({ day, column, kind, isSigned, isToday }) => {
      const [left, top] = [COLUMN * column, ROW * Math.floor((day - 1 + before) / attendance.WEEK)];
      const [ten, one] = two(day);
      const cell = at(make("li", "", ...(kind ? [picture(`attendance-${kind}`, 0, 0, 53, 37)] : []), ...(isSigned ? [picture("attendance-ring", 3, -5, 46, 48)] : []), picture(`day-${ten}`, 12, 10, 14, 18), picture(`day-${one}`, 24, 10, 14, 18)), left, top, 53, 37);
      cell.ariaLabel = `${attendance.WEEKDAYS[column]!}, ngày ${day}${isSigned ? ", đã báo danh" : ""}`;
      if (isToday) cell.ariaCurrent = "date";
      return cell;
    });
    return at(make("ol", "attendance-days", ...days), DAY_X, DAY_Y);
  }
  private board(all: Attendance): HTMLElement {
    const { chance } = all.signed;
    const more = press("Tăng Tỉ lệ Bạo kích", [232.8, 348, 91.5, 32], "plain", () => {
      if (chance >= attendance.FULL_CHANCE) return this.tell("Tỉ lệ Bạo kích đạt 100%.");
      askBox(this.ui, "Tăng tỉ lệ Bạo kích", `Khi phát sinh Bạo kích, ngẫu nhiên nhận thêm 1 phần thưởng. Dùng ${all.chancePrice} vàng để tăng 5% tỉ lệ?`, "Đồng ý", () => void this.act("dailySignInUpActCrit", "Chưa tăng được tỉ lệ."));
    });
    const late = press("Ký bù", [347.5, 348, 69.5, 32], "plain", () => {
      const [day] = attendance.missedDays(all);
      if (day === undefined) return this.tell("Số ngày ký tên tháng này đã hết.");
      askBox(this.ui, "Ký bù", `Xác nhận dùng ${all.latePrice} vàng để ký bù ngày ${day}/${all.month}?`, "Đồng ý", () => void this.act("dailySignInActRetroactive", "Chưa ký bù được."));
    }, 9);
    return make("section", "attendance-board", line(`${all.year} năm ${all.month} tháng`, [130, 10, 150, 24], { size: 15, color: FAINT, align: "center", tag: "h3" }), this.calendar(all),
      ...(all.sellsChance ? [line(`Tỉ lệ Bạo: ${chance}%`, [10, 360, 95, 20], { color: FAINT }), more] : []), late);
  }
  private awards(all: Attendance, daily: readonly HTMLElement[], surprise: readonly HTMLElement[]): HTMLElement {
    const lucky = attendance.WEEKDAYS[all.luckyDay]!;
    const take = press("Nhận", [92.8, 230, 69.5, 32], "plain", () => void this.act("dailySignInActGetAward", "Chưa nhận được thưởng."));
    take.disabled = !attendance.canTakeAward(all);
    const sign = at(make("button", "attendance-sign"), 52.5, 317, 140, 53);
    Object.assign(sign, { type: "button", disabled: all.signed.days.has(all.today), ariaLabel: all.signed.days.has(all.today) ? "Hôm nay đã báo danh" : "Báo danh nhận thưởng" });
    sign.addEventListener("click", () => void this.act("dailySignInActDoSignin", "Chưa báo danh được."));
    const offer = all.gold > 0 ? `tuần này tiêu đủ ${number.format(all.need)} vàng trong sự kiện nhận ${number.format(all.gold)} Vcoin.` : "tháng này chưa có mốc thưởng.";
    const none = surprise.length > 0 ? [] : [line("Hiện chưa có phần thưởng.", [10, 114, 225, 20])];
    return make("section", "well attendance-awards",
      line("1. Mỗi ngày báo danh nhận thưởng", [10, 10, 160, 20]), ...daily.map((gift) => at(gift, 171, 10, 34, 34)),
      lines(`2. Mỗi ${attendance.WEEKDAYS[all.surpriseDay]!.toLowerCase()} (ngày vui vẻ): ngẫu nhiên nhận 1 phần thưởng sau`, [10, 58, 225, 40]), ...surprise.map((gift, index) => at(gift, 10 + GIFT * index, 106, 34, 34)), ...none,
      lines(`3. Mỗi ${lucky.toLowerCase()} (ngày cảm ơn): ${offer}`, [10, 158, 225, 66]), take,
      lines("4. Khi phát sinh Bạo kích, phần thưởng nhận sẽ tăng.", [10, 278, 225, 39]), sign);
  }
  private async drawRules(rules: HTMLElement, extra: readonly Gift[]): Promise<void> {
    rules.replaceChildren(make("ol", "", ...RULES.map((words) => make("li", "", words))), make("h3", "", "Phần thưởng Bạo kích"), make("div", "attendance-gifts", ...await this.gifts(extra)));
  }
}
