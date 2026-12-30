/** "Tự động hoàn thành phụ bản" in the places of the original (AutoTaskPanel, AutoTaskBox). */
import "./sweepPanel.css";
import { haveOf } from "../game/mount.ts";
import type { Session } from "../game/session.ts";
import { BOOK, busyLevel, clockWords, DUNGEONS, lengthOf, LEVELS, sweepsOf, type Dungeon, type Sweeps } from "../game/sweeps.ts";
import { askBox, attempt, choiceInput } from "./ask.ts";
import { gameRules } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, told } from "./exact.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";

const NAME = "Tự động hoàn thành phụ bản";
const [IN_PAGE, IN_ROW] = [6, 3];
const SECOND = 1000;
const YELLOW = { color: "#ffff00" } as const;

export class SweepPanel {
  private box: HTMLElement | undefined;
  private news: Sweeps | undefined;
  private page = 0;
  private chosen: ReadonlyMap<number, number> = new Map();
  private ticking: ReturnType<typeof setInterval> | undefined;
  private isAsked = false;
  private readonly body = make("div");
  private readonly turner = pager((step) => { this.page += step; this.draw(); });
  private readonly redraw = (): void => this.draw();

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.listen("onAutoTaskLogin", (news) => { if (!news || !this.box) return; this.news = sweepsOf(news, Date.now()); this.isAsked = false; this.draw(); });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private close(): void {
    clearInterval(this.ticking);
    this.session.thingsChanged.delete(this.redraw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private async open(): Promise<void> {
    const [answer, { sweeps }] = await Promise.all([this.session.ask("getAutoTaskData"), gameRules()]);
    if (this.box) return;
    [this.news, this.page, this.isAsked] = [sweepsOf(answer, Date.now()), 0, false];
    this.box = originalWindow(NAME, { width: 720, height: 450 }, () => this.close(), at(make("div", "area"), 10, 39, 700, 381), told(sweeps, [20, 284, 680, 132]), at(this.turner.view, 286, 257), this.body);
    this.ticking = setInterval(() => this.tick(), SECOND);
    this.session.thingsChanged.add(this.redraw);
    this.draw();
    showWindow(this.ui, this.box);
  }
  /** Only the clock moves; the server is asked once when the time is over. */
  private tick(): void {
    const { news } = this;
    const running = [...news!.states].find(([, state]) => state === "runs")?.[0];
    if (running === undefined) return;
    const clock = this.body.querySelector(".sweep-runs");
    if (clock) clock.textContent = clockWords(news!.ends - Date.now());
    if (news!.ends > Date.now() || this.isAsked) return;
    this.isAsked = true;
    this.session.sendOnly("autoTaskComplete", running);
  }
  private draw(): void {
    if (!this.box) return;
    const pages = Math.ceil(DUNGEONS.length / IN_PAGE);
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.turner.show(this.page, pages);
    this.body.replaceChildren(...DUNGEONS.slice(this.page * IN_PAGE, (this.page + 1) * IN_PAGE).map((one, index) => at(this.dungeon(one), 20 + (index % IN_ROW) * 226, 49 + Math.floor(index / IN_ROW) * 103, 222, 97)),
      line("Số lần miễn phí：", [440, 257, 100, 20], YELLOW), line(String(this.news!.free), [541, 257, 20, 20]), line("Số sách：", [570, 257, 59, 20], YELLOW), line(String(haveOf(this.session.things, BOOK)), [660, 257, 40, 20]));
  }
  private dungeon(one: Dungeon): HTMLElement {
    const news = this.news!;
    const busy = busyLevel(one, news);
    const chosen = busy ?? this.chosen.get(one.id) ?? 0;
    const id = one.id + chosen;
    const { silver } = one.levels[chosen]!;
    const state = news.states.get(id) ?? "free";
    const level = choiceInput(`Độ khó ${one.name}`, one.levels.map((_, index) => [String(index), LEVELS[index]!] as const));
    level.value = String(chosen);
    level.disabled = busy !== undefined || one.levels.length < 2;
    level.addEventListener("change", () => { this.chosen = new Map([...this.chosen, [one.id, Number(level.value)]]); this.draw(); });
    const words = state === "waits" ? "Đang đợi" : state === "done" ? "Đã hoàn thành" : clockWords(state === "runs" ? news.ends - Date.now() : lengthOf(one.levels[chosen]!));
    const clock = line(words, [55, 34, 100, 27], { align: "center", size: 24, color: "#ff6600", bold: true });
    clock.classList.toggle("sweep-runs", state === "runs");
    const ask = (question: string, call: string, ...more: readonly boolean[]): void => askBox(this.ui, one.name, question, () => this.session.sendOnly(call, id, ...more));
    const buttons = state === "free" ? [press("Bắt đầu", [78, 63, 66, 28], "plain", () => ask(`Xác nhận mất ${silver} bạc?`, "autoTaskStart"))]
      : state === "done" ? [press("Nhận thưởng", [78, 63, 66, 28], "plain", () => this.session.sendOnly("autoTaskGetAward", id))]
        : [press("Dừng", [38, 63, 66, 28], "plain", () => ask("Xác nhận hủy bỏ?", "autoTaskCancel")), press("Hoàn thành ngay", [118, 63, 66, 28], "plain", () => {
          void attempt(this.session, this.tell, this.session.askNumber("autoTaskCompleteByGold", id, true).then((gold) => { if (gold > 0) ask(`Hoàn thành nhanh cần ${gold} vàng, xác nhận tiếp tục?`, "autoTaskCompleteByGold", false); }), "Chưa hỏi được giá.");
        })];
    const runs = line(`${news.runs.get(one.id) ?? 0}/${news.most}`, [162, 38, 50, 20], YELLOW);
    runs.title = "Số lần hôm nay";
    return make("div", "well sweep", runs, line("Tên：", [10, 10, 36, 20], YELLOW), at(make("span", "sweep-name", one.name), 45, 5, 67, 27), line("Độ：", [113, 10, 33, 20], YELLOW), at(level, 150, 5, 65, 27), at(make("div", "well sweep-clock"), 55, 33, 100, 27), clock, ...buttons);
  }
}
