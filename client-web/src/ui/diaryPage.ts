/** The points of the day with their five chests. "Sự kiện hàng ngày" and "Cách chơi" both have this page. */
import { CHESTS, type Diary, type Task, type Way } from "../game/daily.ts";
import type { Session } from "../game/session.ts";
import type { Goal } from "../world/scene.ts";
import { attempt } from "./ask.ts";
import { sample } from "./bench.ts";
import { make } from "./dom.ts";
import { line, lines, press } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at } from "./original.ts";
import { table } from "./tables.ts";

const HOUR = 60;
const RULES = "1. Bảo Rương Năng Nổ mỗi ngày chỉ nhận 1 lần.\n2. Điểm năng nổ đại diện trạng thái hoạt động trong ngày, sẽ reset vào ngày hôm sau, hãy sử dụng kịp thời.";
export interface Ways { readonly travel: (goal: Goal) => Promise<void>; readonly windows: Readonly<Record<number, () => void>> }

export class DiaryPage {
  tasks: readonly Task[] = [];
  constructor(private readonly diary: Diary, private readonly session: Session, private readonly doors: Ways & { readonly left: () => void }, private readonly tell: (words: string) => void) {}
  load(): void { void attempt(this.session, this.tell, this.diary.load(), "Chưa tải được độ năng nổ."); }
  private go(way: Way, name: string): void {
    if (way.goal) return void this.doors.travel(way.goal).then(() => this.doors.left()).catch((error: unknown) => this.tell(error instanceof Error ? error.message : String(error)));
    const open = this.doors.windows[way.window ?? 0];
    if (open) open(); else this.tell(`${name} chưa có trong bản mới.`);
  }
  wayTo(way: Way | undefined, name: string): HTMLElement {
    if (!way) return make("td");
    const link = Object.assign(make("button", "daily-way", way.words), { type: "button", title: way.words });
    link.addEventListener("click", (event) => { event.stopPropagation(); this.go(way, name); });
    return make("td", "", link);
  }
  /** `side` is where the right part starts. */
  draw(width = 470, height = 365, side = 495): readonly HTMLElement[] {
    const { diary } = this;
    const rows = diary.list(this.tasks).map((task) => {
      const row = make("tr", diary.isDone(task) ? "done" : "", make("td", "", task.name), make("td", "", String(task.points)), make("td", "", `${diary.count(task)}/${task.most > 0 ? task.most : "Không giới hạn"}`), this.wayTo(task.way, task.name));
      row.title = task.info;
      return row;
    });
    return [at(make("div", "well", make("div", "scroll daily-list tasks", table(["Nội dung sự kiện", "Độ năng nổ", "Số lần", "Thao tác"], rows))), 20, 75, width, height), at(make("div", "well"), side, 75, 184, height),
      line("Phần thưởng năng nổ", [side + 5, 80, 174, 22], { size: 16, align: "center" }), line("Điểm hiện tại", [side + 25, 106, 95, 18], { color: "#0f0", align: "right" }), line(String(diary.points), [side + 127, 106, 50, 18]),
      line("Đã online", [side + 10, 130, 60, 18]), line(`${Math.floor(diary.online / HOUR)}h${diary.online % HOUR}m`, [side + 72, 130, 70, 18], { color: "#ff6a5a" }), ...CHESTS.flatMap((chest, index) => this.chest(chest, index, side)), lines(RULES, [side + 8, 358, 168, 70])];
  }
  private chest([item, points]: (typeof CHESTS)[number], index: number, side: number): readonly HTMLElement[] {
    const { diary } = this;
    const top = 156 + index * 41;
    const place = at(make("div", "", slot(undefined)), side + 10, top);
    see(sample(false, item)).then((seen) => place.replaceChildren(hint(slot(seen.item, () => undefined), () => explain(seen)))).catch((error: unknown) => console.warn("A chest could not be shown.", error));
    const take = press("Nhận", [side + 133, top + 6, 44, 23], "main", () => { take.disabled = true; void attempt(this.session, this.tell, diary.take(index), "Chưa nhận được bảo rương."); });
    take.disabled = diary.isTaken || diary.points < points;
    return [place, line(`Cần ${points} điểm`, [side + 50, top + 8, 82, 18]), take];
  }
}
