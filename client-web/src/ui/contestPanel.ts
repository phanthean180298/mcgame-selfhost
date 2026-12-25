/** "Đại Tiêu Trừ" in the places of the original (XiaochudasaiPanel): ranks and prizes at the left, the board at the right. The pictures of the gems lie in a file this copy lacks, so they are drawn here. */
import "./contestPanel.css";
import { dict, listOf } from "../game/battle.ts";
import { burstsOf, filledOf, roundOf, STARS, starsOf, type Round } from "../game/gems.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { askBox, attempt } from "./ask.ts";
import { gameRules, number } from "./data.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { slot } from "./frame.ts";
import { GemBoard } from "./gemBoard.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { table } from "./tables.ts";

const NAME = "Đại Tiêu Trừ";
const [PRIZES, PLACES, PRIZE_LEFT, NAME_LEFT] = [[6637, 6638, 6639, 6640, 6641, 6642], ["Top1", "Top2", "Top3", "Top4-5", "Top6-10", "Top11-20"], [27, 77, 130, 180, 232, 285], [26, 76, 129, 176, 223, 274]];
const [ROUNDS, BAR, STAR_LEFT] = [20, [366, 104, 455], [577, 691, 801]] as const;
/** The server drops a call that comes again too soon. */
const PAUSE = 1150;
interface Facts { readonly rounds: number; readonly best: number; readonly played: string; readonly ranked: string }

export class ContestPanel {
  private box: HTMLElement | undefined;
  private facts: Facts = { rounds: 0, best: 0, played: "", ranked: "" };
  private round: Round | undefined;
  private mustEnd = false;
  private isBusy = false;
  private lastMove = 0;
  private readonly words = make("div");
  private readonly rank = make("div", "contest-rank scroll");
  private readonly door = at(make("div", "contest-door", press("Bắt đầu", [177, 210, 96, 30], "main", () => this.start(), 14)), 364, 137, 450, 450);
  private readonly board: GemBoard;

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.board = new GemBoard(() => this.mayMove(), (one, two) => {
      this.lastMove = Date.now();
      this.session.sendOnly("XCDSMoveBox", one, two);
    });
    session.listen("onXCDSGetData", (news) => { if (this.box) this.learn(news); });
    session.listen("onXCDSMoveBox", (news) => { if (this.box) void this.play(news); });
    session.listen("onXCDSRoundEnd", (isOver) => { if (isOver === true) this.mustEnd = true; });
    session.listen("onXCDSRank", (rows) => this.drawRank(rows));
    session.selfChanged.add(() => { if (this.box) this.draw(); });
  }
  toggle(): void {
    if (this.box) { dropWindow(this.box); this.box = undefined; return; }
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    const [{ contest }, prizes] = await Promise.all([gameRules(), Promise.all(PRIZES.map((template) => see(sampleOf({ equipment: false, template, count: 1, bound: true }))))]);
    if (this.box) return;
    [this.round, this.mustEnd, this.isBusy] = [undefined, false, false];
    const awards = prizes.map((one, index) => { const button = slot(one.item); button.ariaLabel = `${PLACES[index]}: ${one.item.name}`; return at(hint(button, () => explain(one)), PRIZE_LEFT[index]!, 101); });
    this.box = originalWindow(NAME, { width: 839, height: 634 }, () => this.toggle(),
      at(make("div", "well"), 9, 40, 334, 480), at(make("div", "well thin"), 19, 50, 314, 108), ...awards,
      ...PLACES.map((words, index) => line(words, [NAME_LEFT[index]!, 137, index === 5 ? 61 : 48, 18])), at(this.rank, 17, 161, 318, 322),
      press("Phần thưởng", [252, 490, 81, 23], "main", () => this.session.sendOnly("XCDSGetAward")), press("Làm mới", [186, 490, 57, 23], "main", () => this.session.sendOnly("XCDSGetRank")),
      at(make("p", "contest-rules scroll", contest), 9, 528, 334, 97),
      at(make("div", "well contest-field"), 351, 40, 480, 585), this.words, at(this.board.view, 367, 140), this.door,
      press("Shop", [782, 45, 39, 23], "main", () => this.tell("Shop điểm sự kiện chưa có danh sách hàng.")),
      press("Dừng", [664, 45, 70, 23], "main", () => this.askEnd()), press("Chơi Lại", [681, 598, 54, 23], "main", () => this.askStart()), press("Làm mới", [751, 598, 57, 23], "main", () => this.askMix()));
    this.box.classList.add("contest");
    this.board.show([]);
    this.drawRank([]);
    this.draw();
    showWindow(this.ui, this.box);
    this.session.sendOnly("getXCDSData");
    this.session.sendOnly("XCDSGetRank");
  }
  private learn(news: Value | undefined): void {
    const { flag, data, activeTime, awardTime } = dict(news ?? null);
    const { r, hs } = dict(flag ?? null);
    this.facts = { rounds: Number(r) || 0, best: Number(hs) || 0, played: String(activeTime ?? ""), ranked: String(awardTime ?? "") };
    this.keep(roundOf(data));
  }
  private keep(round: Round | undefined): void {
    this.round = round;
    this.board.show(round?.board ?? []);
    this.draw();
  }
  private draw(): void {
    const { facts: { rounds, best, played, ranked }, round } = this;
    const reached = starsOf(round?.score ?? 0);
    const bar = at(make("div", "contest-bar", make("i")), BAR[0], BAR[1], BAR[2], 13);
    bar.style.setProperty("--full", String(filledOf(round?.score ?? 0)));
    this.door.hidden = round !== undefined;
    this.words.replaceChildren(line(`Thời gian: ${played}`, [24, 52, 300, 20]), line(`Thời gian XH: ${ranked}`, [24, 74, 300, 20]),
      line(`Điểm cao nhất: ${number.format(best)}`, [366, 49, 145, 20]), line(`Số lần/ngày: ${rounds}/${ROUNDS}`, [366, 72, 145, 20]),
      line(`Số lượt còn: ${round ? round.left : "N/A"}`, [513, 48, 106, 20]), line(`Điểm bàn: ${round ? number.format(round.score) : "N/A"}`, [513, 72, 140, 20]),
      line(`Điểm: ${number.format(numberOf(this.session.self, "xcds2403p"))}`, [664, 72, 157, 20], { align: "right" }), bar,
      ...STARS.map((need, index) => hint(at(make("i", index < reached ? "contest-star on" : "contest-star", "★"), STAR_LEFT[index]!, 96, 28, 28), () => make("p", "", `${need} đạt ${index + 1} sao`))),
      Object.assign(press("+", [622, 47, 18, 18], "main", () => this.askMore()), { ariaLabel: "Mua thêm lượt" }));
  }
  private drawRank(rows: Value | undefined): void {
    const all = listOf(rows ?? null).map(dict);
    this.rank.replaceChildren(table(["XH", "Tên", "Điểm cao nhất"], all.map(({ r, sn, s }) => make("tr", "", make("td", "", String(r)), make("td", "", String(sn)), make("td", "", number.format(Number(s) || 0))))),
      ...(all.length === 0 ? [make("p", "contest-empty", "Chưa có ai trong bảng xếp hạng tuần này.")] : []));
  }
  private mayMove(): boolean {
    if (!this.round || this.isBusy || this.mustEnd) return false;
    if (this.round.left > 0) return true;
    this.tell("Đã dùng hết lượt, có thể dùng vàng để mua thêm 8 lượt và chỉ được mua 1 lần");
    return false;
  }
  private async play(news: Value | undefined): Promise<void> {
    const { flag, steps } = dict(news ?? null);
    const bursts = burstsOf(steps);
    const before = this.round;
    if (flag !== true || !before || bursts.length === 0) return;
    this.isBusy = true;
    await this.board.play(bursts, (score) => { this.round = { ...before, score }; this.draw(); });
    await new Promise((done) => { setTimeout(done, Math.max(0, this.lastMove + PAUSE - Date.now())); });
    this.isBusy = false;
    if (!this.box) return;
    const last = bursts.at(-1)!;
    this.round = { board: last.board, score: last.score, left: before.left - 1 };
    this.draw();
    if (this.mustEnd) this.end();
  }
  private start(): void { this.session.sendOnly("XCDSStartNewRound"); }
  private askStart(): void {
    if (this.round) return this.tell("Hãy bấm Dừng để kết thúc trận này trước.");
    if (this.facts.rounds === 0) return this.start();
    askBox(this.ui, NAME, "Xác định tiêu 100 vàng để khiêu chiến lại?", "Đồng ý", () => this.start());
  }
  private askEnd(): void {
    if (this.round) askBox(this.ui, NAME, "Bạn muốn dừng trận này và nhận thưởng?", "Đồng ý", () => this.end());
  }
  private end(): void {
    void attempt(this.session, this.tell, this.session.askUnless("onSystemSay", "xcdsEndThisRound").then((answer) => {
      const { hs } = dict(dict(answer).flag ?? null);
      this.facts = { ...this.facts, best: Number(hs) || this.facts.best };
      this.mustEnd = false;
      this.keep(undefined);
    }), "Chưa dừng được trận.");
  }
  private askMix(): void {
    if (!this.round || this.isBusy) return;
    askBox(this.ui, NAME, "Mỗi lần làm mới sẽ mất 1 lần di chuyển, xác nhận làm mới?", "Đồng ý", () => void attempt(this.session, this.tell, this.session.askUnless("onSystemSay", "XCDSRefresh").then((answer) => {
      this.keep(roundOf(dict(answer).data ?? null));
      if (this.mustEnd) this.end();
    }), "Chưa làm mới được."));
  }
  private askMore(): void {
    if (!this.round || this.isBusy) return;
    askBox(this.ui, NAME, "Xác định tiêu 100 vàng nhận thêm 8 lượt? Lưu ý, chỉ được mua 1 lần.", "Đồng ý", () => void attempt(this.session, this.tell, this.session.askUnless("onSystemSay", "xcdsDiabetesBuy").then((answer) => {
      if (this.round) this.round = { ...this.round, left: Number(dict(answer).num) || this.round.left };
      this.draw();
    }), "Chưa mua được."));
  }
}
