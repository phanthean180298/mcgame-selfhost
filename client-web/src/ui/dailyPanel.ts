/** "Sự kiện hàng ngày" in the places of the original (DailyActPanel): what is on today, and the points that open the five chests. */
import "./dailyPanel.css";
import { hoursOf, stateOf, type Activity, type DailyData, type Diary } from "../game/daily.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { dailyData } from "./data.ts";
import { DiaryPage, type Ways } from "./diaryPage.ts";
import { make } from "./dom.ts";
import { line, tabsAt } from "./exact.ts";
import { slot } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow, table } from "./tables.ts";

const MINUTE = 60_000;
const GOLD = "#fbca85";
/** The row of pictures at the bottom. */
const EXTRAS = [["dayvip", "Đặc quyền VIP"], ["daygift", "Phúc lợi mỗi ngày"], ["dayauto", "Hoàn thành phụ bản"], ["dayfind", "Hồi phục"], ["daycourse", "Khóa học đặc huấn"]] as const;
export type Extra = (typeof EXTRAS)[number][0];
export interface Doors extends Ways { readonly extras: Partial<Readonly<Record<Extra, () => void>>> }

export class DailyPanel {
  private box: HTMLElement | undefined;
  private data: DailyData = { activities: [], tasks: [] };
  private chosen: Activity | undefined;
  private tab = 0;
  private clock = 0;
  private readonly body = make("div");
  private readonly redraw = (): void => this.draw();
  private readonly page: DiaryPage;
  constructor(private readonly diary: Diary, private readonly session: Session, private readonly ui: HTMLElement, private readonly doors: Doors, private readonly tell: (words: string) => void) {
    this.page = new DiaryPage(diary, session, { ...doors, left: () => this.close() }, tell);
  }

  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, dailyData().then((data) => { this.data = data; this.page.tasks = data.tasks; this.open(); }), "Chưa tải được sự kiện.");
  }
  private open(): void {
    if (this.box) return;
    this.tab = 0;
    const tabs = tabsAt(tabRow("Sự kiện hàng ngày", [{ name: "Sự kiện hôm nay" }, { name: "Độ năng nổ" }], (index) => { this.tab = index; this.draw(); if (index === 1) this.page.load(); }), 16, 46, [92, 66]);
    this.box = originalWindow("Sự kiện hàng ngày", { width: 700, height: 520 }, () => this.close(), tabs, at(make("div", "area"), 10, 65, 680, 385), at(this.body, 0, 0),
      at(make("div", "well daily-extras", ...EXTRAS.map(([key, name]) => this.extra(key, name))), 10, 450, 680, 60));
    this.box.classList.add("daily");
    this.diary.changed.add(this.redraw);
    this.clock = window.setInterval(() => { this.diary.online += 1; this.draw(); }, MINUTE);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    window.clearInterval(this.clock);
    this.diary.changed.delete(this.redraw);
  }
  private extra(key: Extra, name: string): HTMLElement {
    const one = Object.assign(make("button", `daily-extra ${key}`), { type: "button", ariaLabel: name, title: name });
    one.addEventListener("click", this.doors.extras[key] ?? (() => this.tell(`${name} chưa có trong bản mới.`)));
    return one;
  }
  private draw(): void {
    if (!this.box) return;
    const above = this.body.querySelector(".scroll")?.scrollTop ?? 0;
    this.body.replaceChildren(...(this.tab === 0 ? this.today() : this.page.draw()));
    const list = this.body.querySelector(".scroll");
    if (list) list.scrollTop = above;
  }
  private today(): readonly HTMLElement[] {
    const now = new Date();
    const on = this.data.activities.filter(({ time }) => stateOf(time, now));
    if (!this.chosen || !on.includes(this.chosen)) this.chosen = on[0];
    const rows = on.map((one) => {
      const state = stateOf(one.time, now)!;
      const name = Object.assign(make("button", "leaf", one.name), { type: "button" });
      const row = make("tr", "", make("td", "", name), make("td", "", hoursOf(one.time)), make("td", "", one.line), make("td", one.level > Number(this.session.self.level ?? 0) ? "far" : "", String(one.level)), make("td", state === "Đã mở" ? "on" : "off", state), this.page.wayTo(one.way, one.name));
      if (one === this.chosen) row.ariaCurrent = "true";
      row.addEventListener("click", () => { this.chosen = one; this.draw(); });
      return row;
    });
    const { chosen } = this;
    return [at(make("div", "well", make("div", "scroll daily-list", table(["Tên sự kiện", "Thời gian", "Kênh", "Cấp", "Trạng thái", "Thao tác"], rows))), 20, 75, 472, 365), at(make("div", "well"), 500, 75, 180, 365),
      line("Giới thiệu sự kiện", [510, 83, 160, 18], { size: 13, color: GOLD, align: "center" }), at(make("p", "scroll daily-info", chosen?.info ?? ""), 510, 104, 160, 194), at(make("i", "daily-rule"), 510, 302, 160, 1),
      line("Phần thưởng", [510, 312, 160, 18], { size: 13, color: GOLD, align: "center" }),
      at(make("div", "daily-prizes", ...(chosen?.prizes ?? []).map(([words, picture]) => { const one = slot({ name: words, picture: picture && `/art/deed/${picture}`, quality: "common", count: 1 }, () => undefined); one.title = words; return one; })), 513, 336, 156)];
  }
}
