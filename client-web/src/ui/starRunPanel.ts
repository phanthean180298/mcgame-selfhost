/** The automatic run through one palace: how many fights, the time that is left, and what came of it. The places are those of the original (TaskSweepPanel). */
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import type { Dict } from "../game/battle.ts";
import * as sky from "../game/starMap.ts";
import type { Run } from "../game/starMap.ts";
import { askBox, attempt } from "./ask.ts";
import { coloured } from "./colouredWords.ts";
import { starData } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, stepper, told } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const SIZE = { width: 500, height: 346 };
const SECOND = 1000;
const NAME = "Tự động hoàn thành Tinh cung";
const [DARK_RED, HOUR] = ["#3c0b12", 3600] as const;
/** The dots behind the fight that runs now. */
const DOTS = 3;
const orange = (words: string): string => `{#FA5B05|${words}}`;
const gained = (words: string, value: number): string => `{#00EEEE|${words}:}{#FFFFFF|${Math.round(value)}}`;

export class StarRunPanel {
  private box: HTMLElement | undefined;
  private run: Run | undefined;
  /** When a running one ends, or 0. */
  private ends = 0;
  private guide = "";
  private results: readonly string[] = [];
  /** The fights of the run that are written already. */
  private done = 0;
  private wanted = 1;
  private dots = 0;
  private isBusy = false;
  private timer: ReturnType<typeof setInterval> | undefined;
  private readonly words = make("p");
  private readonly time = line("", [301.5, 74, 187.5, 57], { size: 50, bold: true, color: DARK_RED });

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  async open(palace: number, level: number): Promise<void> {
    const [run, { guides }] = await Promise.all([sky.openRun(this.session, palace, level), starData()]);
    this.guide = guides[1] ?? "";
    [this.run, this.results, this.done, this.wanted] = [run, [], 0, 1];
    this.ends = run.ran > 0 ? Date.now() + (run.fights * run.fightSeconds - run.ran) * SECOND : 0;
    dropWindow(this.box);
    this.box = originalWindow(NAME, SIZE, () => this.close(), at(make("div", "area"), 20, 39, 459, 285), at(make("div", "star-run"), 0, 0));
    this.time.classList.add("star-time");
    this.timer ??= setInterval(() => this.passTime(), SECOND);
    this.draw();
    showWindow(this.ui, this.box);
  }
  /** As in the original, closing the window stops the run. */
  private close(): void {
    const { run } = this;
    if (this.ends && run) return this.askStop(run, () => this.shut());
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
  private get fights(): number { return this.ends ? this.run!.fights : this.wanted; }
  private get left(): number { return this.ends ? (this.ends - Date.now()) / SECOND : this.fights * (this.run?.fightSeconds ?? 0); }
  /** How many fights of a running one are over. */
  private get over(): number {
    const { run } = this;
    return run && this.ends ? Math.min(run.fights - 1, Math.max(0, Math.floor((run.fights * run.fightSeconds - this.left) / run.fightSeconds))) : this.done;
  }
  private passTime(): void {
    this.dots = (this.dots % DOTS) + 1;
    const { run } = this;
    if (!run || !this.ends) return;
    if (this.over > this.done) this.draw(); else this.write();
    if (this.ends > Date.now() || this.isBusy) return;
    this.act(async () => {
      const news = await sky.endRun(this.session, run.task);
      if (news.flag) this.finish(run, run.fights, news);
      else this.ends = Date.now() + Math.max(1, numberOf(news, "leftTime")) * SECOND;
    }, "Chưa nhận được kết quả.");
  }
  /** Writes the fights up to this one under what is there already. */
  private count(run: Run, fights: number): void {
    const lines = Array.from({ length: Math.max(0, fights - this.done) }, (_, index) => [orange(`Trận ${this.done + index + 1} kết thúc`), gained("Kinh nghiệm nhận", run.exp), "----------------"]);
    this.results = [...this.results, ...lines.flat()];
    this.done = Math.max(this.done, fights);
  }
  private write(): void {
    const { run } = this;
    const lines = this.ends ? [...this.results, orange(`Trận ${this.done + 1}${".".repeat(this.dots)}`)] : this.results;
    this.words.replaceChildren(...(lines.length > 0 ? coloured(lines.join("\n")) : [this.guide]));
    if (this.ends) this.words.scrollTop = this.words.scrollHeight;
    const left = run ? this.left : 0;
    this.time.textContent = sky.timeLeft(left);
    this.time.style.left = `calc(${left >= HOUR ? 290.5 : 301.5} * var(--d))`;
    this.time.style.fontSize = `calc(${left >= HOUR ? 47 : 50} * var(--d))`;
  }
  private finish(run: Run, fights: number, news: Dict): void {
    this.count(run, fights);
    this.ends = 0;
    this.run = { ...run, ran: 0, left: Math.max(0, run.left - fights) };
    this.end(`${run.name}Tự động kết thúc`, news);
  }
  private end(title: string, news: Dict): void {
    this.results = [...this.results, orange(title), ...(["expAdd", "moneyAdd"] as const).filter((key) => numberOf(news, key) > 0).map((key) => gained(key === "expAdd" ? "Kinh nghiệm tích lũy" : "Ngân phiếu tích lũy", numberOf(news, key)))];
  }
  private askStart(run: Run): void {
    const fights = this.wanted;
    if (fights <= 0) return;
    askBox(this.ui, "", `Xác nhận tự động hoàn thành ${run.name}?`, () => this.act(async () => {
      const { id } = await sky.startRun(this.session, run.task, fights);
      if (id === undefined) throw new Error("Chưa bắt đầu được.");
      this.run = { ...run, fights };
      this.done = 0;
      this.ends = Date.now() + fights * run.fightSeconds * SECOND;
    }, "Chưa bắt đầu được. Hãy xem lại chỗ trống trong túi."));
  }
  private askStop(run: Run, after: () => void): void {
    askBox(this.ui, "", `Xác nhận bỏ tự động hoàn thành ${run.name}?`, () => this.act(async () => {
      const news = await sky.stopRun(this.session, run.task);
      this.ends = 0;
      this.end(`${run.name}Tự động hủy bỏ`, news);
      after();
    }, "Chưa dừng được."));
  }
  private askPay(run: Run): void {
    const fights = this.fights;
    if (fights <= 0) return;
    askBox(this.ui, "", coloured(`Xác nhận tiêu phí {#FF0033|${sky.goldFor(this.left)} vàng} để trực tiếp hoàn thành ${run.name}?`), () => this.act(async () => {
      const news = await sky.payRun(this.session, run.task, fights);
      if (news.flag) this.finish(run, fights, news);
    }, "Chưa hoàn thành nhanh được. Hãy xem lại số vàng."));
  }
  private draw(): void {
    const { box, run } = this;
    if (!box || !run) return;
    const isRunning = this.ends > 0;
    if (isRunning) this.count(run, this.over);
    this.wanted = Math.min(this.wanted, Math.max(1, run.left));
    const go = press(isRunning ? "Hủy bỏ" : "Bắt đầu", [307, 286, 66, 28], "plain", () => (isRunning ? this.askStop(run, () => undefined) : this.askStart(run)));
    const fast = press("Hoàn thành nhanh", [376, 286, 112, 28], "plain", () => this.askPay(run));
    go.disabled = this.isBusy || (!isRunning && run.left === 0);
    fast.disabled = go.disabled;
    const palace = at(make("select", "", make("option", "", run.name)), 343, 168, 117, 27);
    Object.assign(palace, { disabled: true, ariaLabel: "Tinh cung" });
    this.write();
    box.querySelector(".star-run")!.replaceChildren(told(this.words, [30, 49, 242, 265]), line("Thời gian yêu cầu", [280, 56, 190, 20], { bold: true }), this.time,
      line(`Tiến độ: ${this.done}/${isRunning ? run.fights : ""}`, [280, 139, 85, 20], { bold: true }), ...(isRunning ? [] : [stepper([365, 137, 45, 22], "Số trận", this.wanted, Math.max(1, run.left), (value) => { this.wanted = value; this.write(); })]),
      line("Tinh cung: ", [280, 171, 66, 20], { bold: true }), palace, line(`Số lượng túi cần: ${run.room}`, [280, 203, 200, 20], { bold: true }), line("Hãy luôn giữ đủ chỗ trống", [280, 235, 200, 20], { bold: true }), go, fast);
  }
}
