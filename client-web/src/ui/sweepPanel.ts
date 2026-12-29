/** "Tự động hoàn thành phụ bản" in the places of the original (AutoTaskPanel, AutoTaskBox). */
import "./sweepPanel.css";
import { haveOf } from "../game/mount.ts";
import type { Session } from "../game/session.ts";
import { BOOK, busyLevel, clockWords, DUNGEONS, lengthOf, LEVELS, sweepsOf, type Dungeon, type Sweeps } from "../game/sweeps.ts";
import { askBox, attempt, choiceInput } from "./ask.ts";
import { coloured } from "./colouredWords.ts";
import { gameRules, number } from "./data.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";

const NAME = "Tự động hoàn thành phụ bản";
const [IN_PAGE, IN_ROW] = [6, 3];
const SECOND = 1000;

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
    this.box = originalWindow(NAME, { width: 720, height: 450 }, () => this.close(), at(make("div", "well"), 10, 39, 700, 238), at(make("p", "sweep-rules scroll", ...coloured(sweeps)), 20, 284, 680, 150), at(this.turner.view, 286, 254), this.body);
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
      line(`Số lần miễn phí：${this.news!.free}`, [470, 254, 120, 20]), line(`Số sách：${number.format(haveOf(this.session.things, BOOK))}`, [600, 254, 100, 20]));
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
    const clock = line(words, [56, 34, 110, 24], { align: "center", size: 15, color: "#ffd700" });
    clock.classList.toggle("sweep-runs", state === "runs");
    const ask = (question: string, call: string, ...more: readonly boolean[]): void => askBox(this.ui, one.name, question, () => this.session.sendOnly(call, id, ...more));
    const buttons = state === "free" ? [press("Bắt đầu", [76, 66, 70, 24], "plain", () => ask(`Xác nhận mất ${number.format(silver)} bạc?`, "autoTaskStart"))]
      : state === "done" ? [press("Nhận thưởng", [66, 66, 90, 24], "plain", () => this.session.sendOnly("autoTaskGetAward", id))]
        : [press("Dừng", [30, 66, 66, 24], "plain", () => ask("Xác nhận hủy bỏ?", "autoTaskCancel")), press("Hoàn thành ngay", [106, 66, 100, 24], "plain", () => {
          void attempt(this.session, this.tell, this.session.askNumber("autoTaskCompleteByGold", id, true).then((gold) => { if (gold > 0) ask(`Hoàn thành nhanh cần ${number.format(gold)} vàng, xác nhận tiếp tục?`, "autoTaskCompleteByGold", false); }), "Chưa hỏi được giá.");
        })];
    return make("div", "well thin sweep", line(`Tên：${one.name}`, [8, 8, 128, 20]), line("Độ：", [138, 8, 26, 20]), at(level, 160, 7, 58, 22), clock, ...buttons);
  }
}
