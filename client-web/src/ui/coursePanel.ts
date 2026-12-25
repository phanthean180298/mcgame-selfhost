/** "Khóa Học Đặc Huấn" in the places of the original (texunkecheng). */
import "./coursePanel.css";
import { bigAfter, courseOf, LEVEL_EXP, LEVEL_GOLD, LEVELS, PAID_GOLD, type Award, type Course, type CourseData, type Goal } from "../game/course.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { askBox, attempt } from "./ask.ts";
import { courseData, number } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, stepper, tabsAt } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const NAME = "Khóa Học Đặc Huấn";
const [DAILY, WEEKLY] = [1, 2];
const pictureOf = (path: string): string => `url("/art/icons/${path}")`;
const [GOAL_WIDTH, GOAL_HEIGHT] = [375, 104];

export class CoursePanel {
  private box: HTMLElement | undefined;
  private data: CourseData | undefined;
  private things: ReadonlyMap<Award, Seen> = new Map();
  private news: Value | undefined;
  private tab = 0;
  private goalTab = 0;
  private readonly rules = at(make("p", "course-rules scroll"), 16, 48, 588, 119);
  private readonly head = make("div");
  private readonly body = make("div");

  private readonly banner = at(make("div", "course-banner"), 633, 48, 167, 183);

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.listen("onTXKCGetData", (news) => { this.news = news; if (this.box) this.draw(); });
  }
  toggle(): void {
    if (this.box) { dropWindow(this.box); this.box = undefined; return; }
    void attempt(this.session, this.tell, this.open(), "Chưa mở được khóa học.");
  }
  private async open(): Promise<void> {
    const data = this.data ?? await courseData();
    if (this.things.size === 0) this.things = new Map(await Promise.all([...data.free, ...data.paid].map(async (award) => [award, await see(sampleOf({ equipment: false, template: award[0], count: award[1], bound: true }))] as const)));
    if (this.box) return;
    [this.data, this.tab, this.goalTab, this.news] = [data, 0, 0, undefined];
    this.banner.style.backgroundImage = pictureOf(data.pictures.banner);
    this.box = originalWindow(NAME, { width: 839, height: 585 }, () => this.toggle(), at(make("div", "well"), 8, 38, 823, 538), this.rules, this.banner, this.head,
      tabsAt(tabRow(NAME, [{ name: "Tiến độ khóa học" }, { name: "Nhiệm vụ hàng ngày/tuần" }], (index) => { this.tab = index; this.draw(); }), 29, 235, [150, 180]), at(make("div", "well thin"), 16, 260, 806, 308), this.body);
    this.draw();
    showWindow(this.ui, this.box);
    this.session.sendOnly("getTXKCData");
  }
  private draw(): void {
    const data = this.data!;
    const course = courseOf(this.news ?? null, data);
    this.rules.textContent = data.rules.replace("{start}", course.start).replace("{end}", course.end);
    const bar = at(make("div", "soul-bar", make("i"), make("b", "", `${course.exp} / ${LEVEL_EXP}`)), 111, 181, 363, 16);
    bar.querySelector("i")!.style.transform = `scaleX(${course.exp / LEVEL_EXP})`;
    this.head.replaceChildren(line(`Level: ${course.level}`, [16, 179, 90, 20]), line(`Ngày còn lại: ${course.days}`, [16, 202, 150, 20]), bar,
      course.isPaid ? press("Mua exp khóa học", [494, 175, 110, 32], "main", () => this.askLevels(course)) : press("Mua Khóa Học Cao Cấp", [494, 175, 110, 32], "main", () => this.askPaid()),
      press("Shop Bút Chì", [494, 217, 110, 32], "main", () => this.session.sendOnly("openTXKCShop")));
    if (this.tab === 0) this.drawSteps(course, data); else this.drawGoals(course);
  }
  private gift(award: Award, isTaken: boolean): HTMLElement {
    const seen = this.things.get(award)!;
    const button = slot(seen.item);
    button.ariaLabel = seen.item.name;
    button.classList.toggle("taken", isTaken);
    return hint(button, () => explain(seen));
  }
  private drawSteps(course: Course, { free, paid, pictures }: CourseData): void {
    const steps = free.map((award, index) => {
      const level = index + 1;
      const lock = hint(make("i", "course-lock"), "Mở khóa học cao cấp để nhận");
      lock.style.backgroundImage = pictureOf(pictures.lock);
      const step = make("div", level === course.level ? "course-step now" : "course-step", at(this.gift(paid[index]!, level <= course.paidTaken), 15, 20, 32, 32),
        ...(course.isPaid ? [] : [at(lock, 4, 48, 28, 28)]), line(`Lv${level}`, [2, 79, 58, 22], { size: 14, align: "center" }), at(this.gift(award, level <= course.freeTaken), 15, 121, 32, 32));
      step.style.backgroundImage = pictureOf(pictures.step);
      return step;
    });
    const row = at(make("div", "course-row", ...steps), 123, 326, 560, 184);
    const big = bigAfter(course.level);
    const [freeButton, paidButton] = [press("Phần thưởng khóa học", [203, 535, 140, 28], "main", () => this.session.sendOnly("takeTXKCFreeAward")), press("Phần thưởng khóa học cao cấp", [26, 535, 160, 28], "main", () => this.session.sendOnly("takeTXKCAdvanAward"))];
    freeButton.disabled = course.level <= course.freeTaken;
    paidButton.disabled = !course.isPaid || course.level <= course.paidTaken;
    this.body.replaceChildren(line("Cao cấp", [26, 352, 92, 20], { align: "center", color: "#ffd700" }), line("Thường", [26, 455, 92, 20], { align: "center" }), row, freeButton, paidButton,
      ...(big ? [line(`Quà Lv${big}`, [700, 312, 100, 20], { align: "center", color: "#ffd700" }), at(this.gift(paid[big - 1]!, false), 733, 349, 32, 32), at(this.gift(free[big - 1]!, false), 733, 452, 32, 32)] : []));
    requestAnimationFrame(() => { const shown = row.children[Math.max(0, Math.min(LEVELS, course.level) - 1)] as HTMLElement | undefined; if (shown) row.scrollLeft = shown.offsetLeft - (row.firstElementChild as HTMLElement).offsetLeft; });
  }
  private drawGoals(course: Course): void {
    const row = tabRow("Nhiệm vụ", [{ name: "Nhiệm vụ hàng ngày" }, { name: "Nhiệm vụ hàng tuần" }], (index) => { this.goalTab = index; this.draw(); });
    [...row.querySelectorAll("button")].forEach((button, index) => { button.ariaSelected = String(index === this.goalTab); });
    const goals = this.goalTab === 0 ? course.daily : course.weekly;
    const door = at(make("div", "course-banner", press("Mở Nhiệm Vụ Hàng Ngày", [298, 118, 180, 28], "main", () => this.session.sendOnly("takeTXKCDailyQuest"))), 31, 297, 776, 263);
    door.style.backgroundImage = pictureOf(this.data!.pictures.room);
    this.body.replaceChildren(tabsAt(row, 39, 268, [140, 140]), goals
      ? at(make("div", "course-goals scroll", ...goals.map((goal, index) => at(this.goal(goal), 10 + (index % 2) * GOAL_WIDTH, 10 + Math.floor(index / 2) * GOAL_HEIGHT, 365, 94))), 31, 297, 776, 263)
      : door);
  }
  private goal({ id, words, exp, isSpecial, isReady }: Goal): HTMLElement {
    const take = press("Nhận", [282, 26, 73, 25], "main", () => this.session.sendOnly("TXKCGetProgressEXP", this.goalTab === 0 ? DAILY : WEEKLY, id));
    take.disabled = !isReady;
    const card = make("div", isSpecial ? "course-goal special" : "course-goal", line(words, [10, 22, 268, 22], { size: 15 }), line(`EXP nhận: ${exp}`, [10, 54, 200, 20]), take);
    if (isSpecial) card.style.backgroundImage = pictureOf(this.data!.pictures.special);
    return card;
  }
  private askPaid(): void {
    askBox(this.ui, "Mua khóa học cao cấp", `Xác định dùng ${PAID_GOLD} vàng để mở khóa học cao cấp?`, "Đồng ý", () => this.session.sendOnly("openTXKCAdvanceCourse"));
  }
  private askLevels({ level }: Course): void {
    const most = LEVELS - level;
    if (most <= 0) return this.tell("Khóa học đã đạt cấp cao nhất.");
    let count = 1;
    const [up, cost] = [line("", [146, 71, 140, 20]), line("", [146, 93, 140, 20])];
    const say = (): void => { up.textContent = `Tăng ${count} cấp (${number.format(count * LEVEL_EXP)} EXP)`; cost.textContent = `Cần tiêu ${number.format(count * LEVEL_GOLD)} vàng`; };
    const away = (): void => dropWindow(box);
    const sure = (): void => askBox(this.ui, "Mua exp khóa học", `Xác định tiêu ${number.format(count * LEVEL_GOLD)} vàng để mua ${number.format(count * LEVEL_EXP)} exp, tăng Khóa Học Đặc Huấn lên lv${level + count}?`, "Đồng ý", () => { away(); this.session.sendOnly("buyTXKCEXP", count); });
    const box = originalWindow("Chọn lượng exp mua", { width: 292, height: 170 }, away, line(`Chọn mua exp, ${LEVEL_GOLD} Vàng = ${LEVEL_EXP} EXP`, [12, 44, 268, 20]), line("Số cấp:", [12, 78, 50, 20]),
      stepper([62, 77, 74, 22], "Số cấp", count, most, (value) => { count = Math.max(1, value); say(); }), up, cost, press("Xác nhận", [15, 130, 100, 26], "main", sure), press("Hủy bỏ", [168, 130, 100, 26], "plain", away));
    say();
    showWindow(this.ui, box);
  }
}
