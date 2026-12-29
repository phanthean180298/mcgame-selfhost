/** The points of the day with their five chests. "Sự kiện hàng ngày" and "Cách chơi" both have this page, the second one without the way to each deed. */
import { CHESTS, type Diary, type Task, type Way } from "../game/daily.ts";
import type { Session } from "../game/session.ts";
import type { Goal } from "../world/scene.ts";
import { attempt } from "./ask.ts";
import { sample } from "./bench.ts";
import { make, wordsOf } from "./dom.ts";
import { line, press, type Spot } from "./exact.ts";
import { slot } from "./frame.ts";
import { Grid, type Head } from "./grid.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at } from "./original.ts";

const HOUR = 60;
const FIRST_RULE = "1. Bảo Rương Năng Nổ mỗi ngày chỉ nhận 1 lần.";
const RULE = "\n2. Điểm năng nổ đại diện trạng thái hoạt động trong ngày, sẽ reset vào ngày hôm sau, hãy sử dụng kịp thời.";
const GREEN = "#00ff00";
interface Places { readonly well: Spot; readonly grid: Spot; readonly heads: readonly Head[]; readonly side: Spot; readonly points: readonly [words: number, count: number] }
const WITH_WAYS: Places = { well: [20, 75, 470, 365], grid: [30, 85, 450, 345], heads: [["Nội dung sự kiện", 191], ["Độ năng nổ", 77], ["Số lần", 77], ["Thao tác", 89]], side: [495, 75, 184, 365], points: [533, 623] };
const WITHOUT: Places = { well: [20, 75, 420, 345], grid: [30, 85, 400, 325], heads: [["Nội dung sự kiện", 206], ["Độ năng nổ", 89], ["Số lần", 89]], side: [445, 75, 184, 345], points: [455, 580] };
export interface Ways { readonly travel: (goal: Goal) => Promise<void>; readonly windows: Readonly<Record<number, () => void>> }

export class DiaryPage {
  tasks: readonly Task[] = [];
  private grid: Grid | undefined;
  constructor(private readonly diary: Diary, private readonly session: Session, private readonly doors: Ways & { readonly left: () => void }, private readonly tell: (words: string) => void) {}
  load(): void { void attempt(this.session, this.tell, this.diary.load(), "Chưa tải được độ năng nổ."); }
  private go(way: Way, name: string): void {
    if (way.goal) return void this.doors.travel(way.goal).then(() => this.doors.left()).catch((error: unknown) => this.tell(wordsOf(error)));
    const open = this.doors.windows[way.window ?? 0];
    if (open) open(); else this.tell(`${name} chưa có trong bản mới.`);
  }
  wayTo(way: Way | undefined, name: string): HTMLElement | string {
    if (!way) return "";
    const link = Object.assign(make("button", "daily-way", way.words), { type: "button", title: way.words } as const);
    link.addEventListener("click", (event) => { event.stopPropagation(); this.go(way, name); });
    return link;
  }
  /** The table stays the same one while the page is drawn again, so that it keeps its place. */
  draw(hasWays = true): readonly HTMLElement[] {
    const { diary } = this;
    const { well, grid, heads, side, points } = hasWays ? WITH_WAYS : WITHOUT;
    if (!this.grid) {
      this.grid = new Grid("Độ năng nổ", grid, heads);
      this.grid.element.classList.add("middle", ...(hasWays ? ["tall"] : []));
    }
    this.grid.fill(diary.list(this.tasks).map((task) => {
      const name = hint(make("i", diary.isDone(task) ? "daily-done" : "", task.name), task.info);
      const cells = [name, String(task.points), `${diary.count(task)}/${task.most > 0 ? task.most : "Không giới hạn"}`];
      return { id: String(task.id), cells: hasWays ? [...cells, this.wayTo(task.way, task.name)] : cells };
    }));
    const [left] = side;
    const [words, count] = points;
    return [at(make("div", "well"), ...well), this.grid.element, at(make("div", "well"), ...side),
      line("Phần thưởng năng nổ", [left + 13, 80, 160, 22], { size: 16, align: "center" }), line("Điểm hiện tại", [words, 108, 85, 20], { color: GREEN }), line(String(diary.points), [count, 108, 45, 20]),
      line("Đã online", [left + 10, 131, 62, 20]), line(`${Math.floor(diary.online / HOUR)}h${diary.online % HOUR}m`, [left + 72, 131, 70, 20]), ...CHESTS.flatMap((chest, index) => this.chest(chest, index, left)),
      at(make("p", "daily-rules", make("b", "", FIRST_RULE), RULE), left + 6, 351, 174, 68)];
  }
  private chest([item, points]: (typeof CHESTS)[number], index: number, side: number): readonly HTMLElement[] {
    const { diary } = this;
    const top = 155 + index * 40;
    const place = at(make("div", "", slot(undefined)), side + 10, top);
    see(sample(false, item)).then((seen) => place.replaceChildren(hint(slot(seen.item, () => undefined), () => explain(seen)))).catch((error: unknown) => console.warn("A chest could not be shown.", error));
    const take = press("Nhận", [side + 140, top + 5, 38, 23], "plain", () => { take.disabled = true; void attempt(this.session, this.tell, diary.take(index), "Chưa nhận được bảo rương."); });
    take.disabled = diary.isTaken || diary.points < points;
    return [place, line(`Cần ${points} điểm`, [side + 55, top + 10, 82, 20]), take];
  }
}
