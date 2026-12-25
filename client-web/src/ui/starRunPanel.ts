/** The automatic run through one palace: how many fights, the time that is left, and what came of it. */
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import type { Dict } from "../game/battle.ts";
import * as sky from "../game/starMap.ts";
import type { Run } from "../game/starMap.ts";
import { clock } from "../game/stars.ts";
import { askBox, attempt } from "./ask.ts";
import { number, starData } from "./data.ts";
import { make } from "./dom.ts";
import { button } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { countBox } from "./starParts.ts";

const SIZE = { width: 500, height: 346 };
const SECOND = 1000;

export class StarRunPanel {
  private box: HTMLElement | undefined;
  private run: Run | undefined;
  /** When a running one ends, or 0. */
  private ends = 0;
  private guide = "";
  private results: readonly string[] = [];
  private isBusy = false;
  private count = countBox(1);
  private timer: ReturnType<typeof setInterval> | undefined;
  private readonly time = make("output", "star-run-time");

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  async open(palace: number, level: number): Promise<void> {
    const [run, { guides }] = await Promise.all([sky.openRun(this.session, palace, level), starData()]);
    this.guide = guides[1] ?? "";
    this.results = [];
    this.run = run;
    this.ends = run.ran > 0 ? Date.now() + (run.fights * run.fightSeconds - run.ran) * SECOND : 0;
    this.count = countBox(1);
    this.count.changed = () => this.tellTime();
    dropWindow(this.box);
    this.box = originalWindow("Tự động hoàn thành Tinh cung", SIZE, () => this.close(), make("div", "star-run"));
    this.timer ??= setInterval(() => this.passTime(), SECOND);
    this.draw();
    showWindow(this.ui, this.box);
  }
  /** As in the original, closing the window stops the run. */
  private close(): void {
    const { run } = this;
    if (this.ends && run) return askBox(this.ui, "Dừng tự động", `Xác nhận bỏ tự động hoàn thành ${run.name}?`, "Dừng", () => this.stop(run, () => this.shut()));
    this.shut();
  }
  private shut(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    dropWindow(this.box);
    this.box = undefined;
    this.ends = 0;
  }
  private act(asked: () => Promise<unknown>, failed: string): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.draw();
    void attempt(this.session, this.tell, asked(), failed).finally(() => { this.isBusy = false; this.draw(); });
  }
  private get fights(): number { return this.ends ? this.run!.fights : this.count.value(); }
  private get left(): number { return this.ends ? (this.ends - Date.now()) / SECOND : this.fights * (this.run?.fightSeconds ?? 0); }
  private tellTime(): void { this.time.textContent = clock(this.left); }
  private passTime(): void {
    this.tellTime();
    const { run } = this;
    if (!run || !this.ends || this.ends > Date.now() || this.isBusy) return;
    this.act(async () => {
      const news = await sky.endRun(this.session, run.task);
      if (news.flag) this.finish(run, run.fights, news);
      else this.ends = Date.now() + Math.max(1, numberOf(news, "leftTime")) * SECOND;
    }, "Chưa nhận được kết quả.");
  }
  private finish(run: Run, fights: number, news: Dict): void {
    this.ends = 0;
    this.run = { ...run, ran: 0, left: Math.max(0, run.left - fights) };
    this.gained(`${run.name} tự động kết thúc`, news);
  }
  private gained(title: string, news: Dict): void {
    this.results = [title, `Kinh nghiệm tích lũy: ${number.format(numberOf(news, "expAdd"))}`, ...(numberOf(news, "moneyAdd") > 0 ? [`Ngân phiếu tích lũy: ${number.format(numberOf(news, "moneyAdd"))}`] : [])];
  }
  private begin(run: Run): void {
    const fights = this.count.value();
    askBox(this.ui, "Tự động hoàn thành", `Xác nhận tự động hoàn thành ${run.name}, ${fights} trận?`, "Bắt đầu", () => this.act(async () => {
      const { id } = await sky.startRun(this.session, run.task, fights);
      if (id === undefined) throw new Error("Chưa bắt đầu được.");
      this.results = [];
      this.run = { ...run, fights };
      this.ends = Date.now() + fights * run.fightSeconds * SECOND;
    }, "Chưa bắt đầu được. Hãy xem lại chỗ trống trong túi."));
  }
  private stop(run: Run, after: () => void): void {
    this.act(async () => {
      const news = await sky.stopRun(this.session, run.task);
      this.ends = 0;
      this.gained(`${run.name} tự động hủy bỏ`, news);
      after();
    }, "Chưa dừng được.");
  }
  private pay(run: Run): void {
    const fights = this.fights;
    askBox(this.ui, "Hoàn thành nhanh", `Xác nhận tiêu phí ${number.format(sky.goldFor(this.left))} vàng để trực tiếp hoàn thành ${run.name}?`, "Hoàn thành", () => this.act(async () => {
      const news = await sky.payRun(this.session, run.task, fights);
      if (news.flag) this.finish(run, fights, news);
    }, "Chưa hoàn thành nhanh được. Hãy xem lại số vàng."));
  }
  private draw(): void {
    const { box, run } = this;
    if (!box || !run) return;
    const isRunning = this.ends > 0;
    this.count.limit(Math.max(1, run.left));
    const done = isRunning ? Math.min(run.fights - 1, Math.floor((run.fights * run.fightSeconds - this.left) / run.fightSeconds)) : 0;
    const go = isRunning ? button("Hủy bỏ", "plain", () => askBox(this.ui, "Dừng tự động", `Xác nhận bỏ tự động hoàn thành ${run.name}?`, "Dừng", () => this.stop(run, () => undefined))) : button("Bắt đầu", "plain", () => this.begin(run));
    const fast = button("Hoàn thành nhanh", "plain", () => this.pay(run));
    go.disabled = this.isBusy || (!isRunning && run.left === 0);
    fast.disabled = this.isBusy || (!isRunning && run.left === 0);
    this.tellTime();
    const words = this.results.length > 0 ? this.results.join("\n") : isRunning ? `Đang tự động hoàn thành ${run.name}.\nMỗi trận nhận ${number.format(run.exp)} kinh nghiệm.` : this.guide;
    box.querySelector(".star-run")!.replaceChildren(at(make("div", "well"), 20, 39, 459, 285), at(make("div", "area"), 30, 49, 242, 265), at(make("div", "scroll star-run-words", words), 40, 59, 222, 245), at(make("span", "", "Thời gian yêu cầu"), 280, 57), at(this.time, 281, 74, 194),
      at(make("span", "", `Tiến độ: ${done}/${isRunning ? run.fights : ""}`), 280, 140), ...(isRunning ? [] : [at(this.count.view, 365, 137)]), at(make("span", "", "Tinh cung: "), 280, 172), at(make("span", "field star-run-name", run.name), 343, 168, 117, 27),
      at(make("span", "", `Số lượng túi cần: ${run.room}`), 280, 204), at(make("span", "", "Hãy luôn giữ đủ chỗ trống"), 280, 236), at(go, 307, 286, 66, 28), at(fast, 376, 286, 112, 28));
  }
}
