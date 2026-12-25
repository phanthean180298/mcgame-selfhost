/** "Sự kiện hàng ngày" in the places of the original (DailyActPanel): what is on today, and the points that open the five chests. */
import "./dailyPanel.css";
import { CHESTS, hoursOf, stateOf, type Activity, type DailyData, type Diary, type Way } from "../game/daily.ts";
import type { Session } from "../game/session.ts";
import type { Goal } from "../world/scene.ts";
import { attempt } from "./ask.ts";
import { sample } from "./bench.ts";
import { dailyData } from "./data.ts";
import { make } from "./dom.ts";
import { line, lines, press, tabsAt } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow, table } from "./tables.ts";

const [HOUR, MINUTE] = [60, 60_000];
const GOLD = "#fbca85";
const RULES = "1. Bảo Rương Năng Nổ mỗi ngày chỉ nhận 1 lần.\n2. Điểm năng nổ đại diện trạng thái hoạt động trong ngày, sẽ reset vào ngày hôm sau, hãy sử dụng kịp thời.";
/** The row of pictures at the bottom. */
const EXTRAS = [["dayvip", "Đặc quyền VIP"], ["daygift", "Phúc lợi mỗi ngày"], ["dayauto", "Hoàn thành phụ bản"], ["dayfind", "Hồi phục"], ["daycourse", "Khóa học đặc huấn"]] as const;
export type Extra = (typeof EXTRAS)[number][0];
export interface Doors { readonly travel: (goal: Goal) => Promise<void>; readonly windows: Readonly<Record<number, () => void>>; readonly extras: Partial<Readonly<Record<Extra, () => void>>> }

export class DailyPanel {
  private box: HTMLElement | undefined;
  private data: DailyData = { activities: [], tasks: [] };
  private chosen: Activity | undefined;
  private tab = 0;
  private clock = 0;
  private readonly body = make("div");
  private readonly redraw = (): void => this.draw();
  constructor(private readonly diary: Diary, private readonly session: Session, private readonly ui: HTMLElement, private readonly doors: Doors, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, dailyData().then((data) => { this.data = data; this.open(); }), "Chưa tải được sự kiện.");
  }
  private open(): void {
    if (this.box) return;
    this.tab = 0;
    const tabs = tabsAt(tabRow("Sự kiện hàng ngày", [{ name: "Sự kiện hôm nay" }, { name: "Độ năng nổ" }], (index) => { this.tab = index; this.draw(); if (index === 1) this.load(); }), 16, 46, [92, 66]);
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
  private load(): void { void attempt(this.session, this.tell, this.diary.load(), "Chưa tải được độ năng nổ."); }
  private extra(key: Extra, name: string): HTMLElement {
    const one = Object.assign(make("button", `daily-extra ${key}`), { type: "button", ariaLabel: name, title: name });
    one.addEventListener("click", this.doors.extras[key] ?? (() => this.tell(`${name} chưa có trong bản mới.`)));
    return one;
  }
  private go(way: Way, name: string): void {
    if (way.goal) return void this.doors.travel(way.goal).then(() => this.close()).catch((error: unknown) => this.tell(error instanceof Error ? error.message : String(error)));
    const open = this.doors.windows[way.window ?? 0];
    if (open) open(); else this.tell(`${name} chưa có trong bản mới.`);
  }
  private wayTo(way: Way | undefined, name: string): HTMLElement {
    if (!way) return make("td");
    const link = Object.assign(make("button", "daily-way", way.words), { type: "button", title: way.words });
    link.addEventListener("click", (event) => { event.stopPropagation(); this.go(way, name); });
    return make("td", "", link);
  }
  private draw(): void {
    if (!this.box) return;
    const above = this.body.querySelector(".scroll")?.scrollTop ?? 0;
    this.body.replaceChildren(...(this.tab === 0 ? this.today() : this.points()));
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
      const row = make("tr", "", make("td", "", name), make("td", "", hoursOf(one.time)), make("td", "", one.line), make("td", one.level > Number(this.session.self.level ?? 0) ? "far" : "", String(one.level)), make("td", state === "Đã mở" ? "on" : "off", state), this.wayTo(one.way, one.name));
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
  private points(): readonly HTMLElement[] {
    const { diary } = this;
    const rows = diary.list(this.data.tasks).map((task) => {
      const row = make("tr", diary.isDone(task) ? "done" : "", make("td", "", task.name), make("td", "", String(task.points)), make("td", "", `${diary.count(task)}/${task.most > 0 ? task.most : "Không giới hạn"}`), this.wayTo(task.way, task.name));
      row.title = task.info;
      return row;
    });
    return [at(make("div", "well", make("div", "scroll daily-list tasks", table(["Nội dung sự kiện", "Độ năng nổ", "Số lần", "Thao tác"], rows))), 20, 75, 470, 365), at(make("div", "well"), 495, 75, 184, 365),
      line("Phần thưởng năng nổ", [500, 80, 174, 22], { size: 16, align: "center" }), line("Điểm hiện tại", [520, 106, 95, 18], { color: "#0f0", align: "right" }), line(String(diary.points), [622, 106, 50, 18]),
      line("Đã online", [505, 130, 60, 18]), line(`${Math.floor(diary.online / HOUR)}h${diary.online % HOUR}m`, [567, 130, 70, 18], { color: "#ff6a5a" }), ...CHESTS.flatMap((chest, index) => this.chest(chest, index)), lines(RULES, [503, 364, 168, 70])];
  }
  private chest([item, points]: (typeof CHESTS)[number], index: number): readonly HTMLElement[] {
    const { diary } = this;
    const top = 156 + index * 41;
    const place = at(make("div", "", slot(undefined)), 505, top);
    see(sample(false, item)).then((seen) => place.replaceChildren(hint(slot(seen.item, () => undefined), () => explain(seen)))).catch((error: unknown) => console.warn("A chest could not be shown.", error));
    const take = press("Nhận", [628, top + 6, 44, 23], "main", () => { take.disabled = true; void attempt(this.session, this.tell, diary.take(index), "Chưa nhận được bảo rương."); });
    take.disabled = diary.isTaken || diary.points < points;
    return [place, line(`Cần ${points} điểm`, [545, top + 8, 82, 18]), take];
  }
}
