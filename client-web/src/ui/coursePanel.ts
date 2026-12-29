/** "Khóa Học Đặc Huấn" in the places of the original (texunkecheng). */
import "./coursePanel.css";
import { bigAfter, courseOf, LEVEL_EXP, LEVEL_GOLD, LEVELS, PAID_GOLD, type Award, type Course, type CourseData, type Goal } from "../game/course.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { askBox, attempt } from "./ask.ts";
import { courseData } from "./data.ts";
import { make } from "./dom.ts";
import { deedBar } from "./deedCard.ts";
import { line, press, stepper, tabsAt, told } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { slot } from "./frame.ts";
import { ground } from "./ground.ts";
import { hint } from "./hover.ts";
import { explain, see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const NAME = "Khóa Học Đặc Huấn";
const [DAILY, WEEKLY] = [1, 2];
const BOLD = { size: 14, bold: true } as const;
const pictureOf = (path: string): string => `url("/art/icons/${path}")`;
const [GOAL_WIDTH, GOAL_HEIGHT] = [373, 102];

export class CoursePanel {
  private box: HTMLElement | undefined;
  private data: CourseData | undefined;
  private things: ReadonlyMap<Award, Seen> = new Map();
  private news: Value | undefined;
  private tab = 0;
  private goalTab = 0;
  private readonly rules = make("p");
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
    this.box = originalWindow(NAME, { width: 839, height: 585 }, () => this.toggle(), ground("course", [1, 32, 836, 553]), told(this.rules, [16, 48, 588, 119]), this.banner, this.head,
      tabsAt(tabRow(NAME, [{ name: "Tiến độ khóa học" }, { name: "Nhiệm vụ hàng ngày/tuần" }], (index) => { this.tab = index; this.draw(); }), 29, 235, [150, 180]), this.body);
    this.draw();
    showWindow(this.ui, this.box);
    this.session.sendOnly("getTXKCData");
  }
  private draw(): void {
    const data = this.data!;
    const course = courseOf(this.news ?? null, data);
    this.rules.textContent = data.rules.replace("{start}", course.start).replace("{end}", course.end);
    this.head.replaceChildren(line(`Level:  ${course.level}`, [16, 179, 85, 23], BOLD), line(`Ngày còn lại: ${course.days}`, [16, 202, 200, 23], BOLD), deedBar(course.exp, LEVEL_EXP, [101, 183, 371, 13], ""), line(`${course.exp} / ${LEVEL_EXP}`, [101, 178, 371, 23], { ...BOLD, align: "center" }),
      course.isPaid ? press("Mua exp khóa học", [494, 175, 110, 32], "plain", () => this.askLevels(course)) : press("Mua Khóa Học Cao Cấp", [494, 175, 110, 32], "plain", () => this.askPaid()),
      press("Khóa Học Đặc Huấn", [494, 217, 110, 32], "plain", () => this.session.sendOnly("openTXKCShop")));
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
        ...(course.isPaid ? [] : [at(lock, 4, 48, 28, 28)]), line(`Lv${level}`, [2, 79, 58, 22], { ...BOLD, align: "center" }), at(this.gift(award, level <= course.freeTaken), 15, 121, 32, 32));
      step.style.backgroundImage = pictureOf(pictures.step);
      return step;
    });
    const row = at(make("div", "course-row", ...steps), 123, 326, 560, 184);
    const big = bigAfter(course.level);
    const [freeButton, paidButton] = [press("Phần thưởng khóa học", [203, 535, 140, 30], "blue", () => this.session.sendOnly("takeTXKCFreeAward")), press("Phần thưởng khóa học cao cấp", [26, 535, 160, 30], "blue", () => this.session.sendOnly("takeTXKCAdvanAward"))];
    freeButton.disabled = course.level <= course.freeTaken;
    paidButton.disabled = !course.isPaid || course.level <= course.paidTaken;
    this.body.replaceChildren(ground("courseSteps", [16, 260, 806, 315]), row, freeButton, paidButton,
      ...(big ? [at(this.gift(paid[big - 1]!, false), 733, 349, 32, 32), at(this.gift(free[big - 1]!, false), 733, 452, 32, 32)] : []));
    requestAnimationFrame(() => { const shown = row.children[Math.max(0, Math.min(LEVELS, course.level) - 1)] as HTMLElement | undefined; if (shown) row.scrollLeft = shown.offsetLeft - (row.firstElementChild as HTMLElement).offsetLeft; });
  }
  private drawGoals(course: Course): void {
    const row = tabRow("Nhiệm vụ", [{ name: "Nhiệm vụ hàng ngày" }, { name: "Nhiệm vụ hàng tuần" }], (index) => { this.goalTab = index; this.draw(); });
    [...row.querySelectorAll("button")].forEach((button, index) => { button.ariaSelected = String(index === this.goalTab); });
    const goals = this.goalTab === 0 ? course.daily : course.weekly;
    const door = at(make("div", "course-banner", press("Mở Nhiệm Vụ Hàng Ngày", [298, 118, 180, 28], "blue", () => this.session.sendOnly("takeTXKCDailyQuest"))), 31, 297, 776, 263);
    door.style.backgroundImage = pictureOf(this.data!.pictures.room);
    this.body.replaceChildren(at(make("div", "well"), 16, 260, 806, 315), at(make("div", "well"), 26, 292, 786, 273), tabsAt(row, 39, 265, [140, 140]), goals
      ? at(make("div", "course-goals scroll", ...goals.map((goal, index) => at(this.goal(goal), (index % 2) * GOAL_WIDTH, Math.floor(index / 2) * GOAL_HEIGHT, 365, 94))), 31, 297, 776, 263)
      : door);
  }
  private goal({ id, words, exp, isSpecial, isReady }: Goal): HTMLElement {
    const take = press("Nhận", [282, 26, 73, 25], "blue", () => this.session.sendOnly("TXKCGetProgressEXP", this.goalTab === 0 ? DAILY : WEEKLY, id));
    take.disabled = !isReady;
    const card = make("div", isSpecial ? "well course-goal special" : "well course-goal", line(words, [10, 22, 270, 24], { size: 16, bold: true }), line(`EXP nhận:  ${exp}`, [10, 54, 200, 20], { bold: true }), take);
    if (isSpecial) card.style.backgroundImage = pictureOf(this.data!.pictures.special);
    return card;
  }
  private askPaid(): void {
    askBox(this.ui, "Mua khóa học cao cấp", `Xác định dùng ${PAID_GOLD} vàng để mở khóa học cao cấp?`, () => this.session.sendOnly("openTXKCAdvanceCourse"));
  }
  private askLevels({ level }: Course): void {
    const most = LEVELS - level;
    if (most <= 0) return this.tell("Khóa học đã đạt cấp cao nhất.");
    let count = 1;
    const [up, cost] = [line("", [157, 71, 130, 23], { size: 14 }), line("", [157, 93, 130, 23], { size: 14, color: "#ff0000" })];
    const say = (): void => { up.textContent = `Tăng lên lv${count}`; cost.textContent = `Cần tiêu ${count * LEVEL_GOLD} vàng`; };
    const away = (): void => dropWindow(box);
    const sure = (): void => askBox(this.ui, "Mua exp khóa học", `Xác định tiêu ${count * LEVEL_GOLD} vàng để mua ${count * LEVEL_EXP}exp tăng cấp Khóa Học Đặc Huấn lên lv${level + count}?`, () => { away(); this.session.sendOnly("buyTXKCEXP", count); });
    const box = originalWindow("Chọn lượng exp mua", { width: 292, height: 170 }, away, line(`Chọn mua exp, ${LEVEL_GOLD} Vàng=${LEVEL_EXP} EXP`, [5, 44, 280, 23], { size: 14 }), line("EXP:", [7, 77, 42, 23], { size: 14 }),
      stepper([48, 77, 96, 22], "Lượng exp mua", LEVEL_EXP, most * LEVEL_EXP, (value) => { count = Math.min(most, Math.max(1, Math.round(value / LEVEL_EXP))); say(); }, LEVEL_EXP), up, cost, press("Xác nhận", [15, 130, 100, 26], "blue", sure), press("Hủy bỏ", [168, 130, 100, 26], "blue", away));
    say();
    showWindow(this.ui, box);
  }
}
