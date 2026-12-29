/** "Chiến Trường Tula" in the places of the original (DotaPanel): how the battle stands, the ranks, the gifts and the rules. */
import "./tulaPanel.css";
import { CASTLE_HP, GUARDS, POWERS, TULA_LINES, standingOf, type Host, type Standing, type TulaData } from "../game/tula.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { sample } from "./bench.ts";
import { tulaData } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, tabsAt, told } from "./exact.ts";
import { slot } from "./frame.ts";
import { Grid } from "./grid.ts";
import { hint } from "./hover.ts";
import { explain, see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const NAME = "Chiến Trường Tula";
const YELLOW = "#ffff00";
const [RANK, GIFTS, RULES] = [1, 2, 3];
const COLUMNS = [["Hạng", 59.5], ["Tên", 198.5], ["Quân doanh", 99.5], ["Điểm chiến đấu", 99.5], ["Thắng PVP", 99]] as const;
/** The chest of a gift, its place, the place of its button, and what the button asks for. */
const PRIZES = [[4753, 280, 182, 256, 222, "dotaGetRankAward"], [4751, 165, 331, 165, 372, "dotaGetWinAward"], [4752, 404, 331, 358, 372, "dotaGetLossAward"]] as const;
/** The upper, middle and lower lane. The words of the picture leave no room for the numbers, so the rows are written here. */
const LANES = ["↑", "–", "↓"];
/** From the left host to the right one. */
const SIDES = [0, 295] as const;

export class TulaPanel {
  private box: HTMLElement | undefined;
  private data: TulaData | undefined;
  private news: Standing | undefined;
  private gifts: readonly Seen[] = [];
  private page = RULES;
  private lane = 0;
  private readonly body = make("div");

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly isThere: () => boolean, private readonly tell: (words: string) => void) {
    session.listen("onDataGetPanelData", (news) => { this.news = standingOf(news ?? null); this.draw(); });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), "Chưa mở được chiến trường.");
  }
  private close(): void { dropWindow(this.box); this.box = undefined; }
  private async open(): Promise<void> {
    [this.data, this.gifts] = await Promise.all([tulaData(), Promise.all(PRIZES.map(([item]) => see(sample(false, item))))]);
    if (this.box) return;
    [this.news, this.page] = [undefined, this.isThere() ? 0 : RULES];
    const waits = (): void => this.tell("Chưa có số liệu của trận đấu.");
    const tabs = tabRow(NAME, [{ name: "Chiến cuộc", ...(this.isThere() ? {} : { shut: () => this.tell("Chỉ xem được khi đang ở trong chiến trường.") }) }, { name: "Xếp hạng" }, { name: "Nhận thưởng" }, { name: "Hướng dẫn" }], (index) => { if ((index === RANK || index === GIFTS) && this.news && !this.news.ranks) waits(); this.page = index; this.draw(); });
    this.box = originalWindow(NAME, { width: 587, height: 465 }, () => this.close(), tabsAt(tabs, 25, 38, [68, 68, 88, 68]), this.body);
    showWindow(this.ui, this.box);
    if (!this.isThere()) tabs.querySelectorAll("button")[RULES]!.click();
    this.session.sendOnly("dotaGetPanelData");
  }
  private draw(): void {
    if (!this.box) return;
    const inside = [() => this.battle(), () => this.ranks(), () => this.prizes(), () => this.rules()][this.page]!();
    this.body.replaceChildren(...inside);
  }
  private picture(index: number): HTMLElement { return at(Object.assign(make("img"), { src: `/art/icons/${this.data!.pictures[index]!}`, alt: "" }), 8, 60, 572, 370); }
  private battle(): readonly HTMLElement[] {
    const { news } = this;
    if (!news) return [this.picture(0)];
    return [this.picture(0), line("Điểm thưởng", [219, 117, 150, 20], { align: "center", color: YELLOW }), line(String(news.mine), [219, 130, 150, 20], { align: "center", color: YELLOW }), ...news.hosts.flatMap((host, index) => this.host(host, SIDES[index]!))];
  }
  private host({ score, hp, towers, level }: Host, left: number): readonly HTMLElement[] {
    const life = at(make("div", "tula-life"), 103 + left, 210, 115, 12);
    life.style.setProperty("--share", String(hp / CASTLE_HP));
    const cell = (words: string, x: number, y: number, width = 45, color = "#ffffff"): HTMLElement => line(words, [x + left, y, width, 20], { align: "center", color });
    return [line(String(score), [118 + left, 120, 60, 36], { align: "center", size: 26, color: "#ff0000" }), life, line(`${hp}/${CASTLE_HP}`, [95 + left, 207, 130, 20], { align: "center", color: YELLOW }),
      at(make("div", "tula-towers"), 60 + left, 251, 172, 56),
      ...towers.flatMap(([outer, inner], lane) => [cell(`Ngoại ${LANES[lane]!} ${outer}%`, 60, 252 + lane * 18, 86, YELLOW), cell(`Nội ${LANES[lane]!} ${inner}%`, 146, 252 + lane * 18, 86, YELLOW)]),
      cell(String(level), 86, 388, 30), cell(POWERS[level] ?? "", 125, 388), cell(GUARDS[level] ?? "", 171, 388)];
  }
  private ranks(): readonly HTMLElement[] {
    const [index, words] = TULA_LINES[this.lane]!;
    const grid = new Grid("Xếp hạng", [16, 114, 556, 308], COLUMNS, undefined, true);
    grid.element.classList.add("tula-ranks");
    grid.fill((this.news?.ranks?.[index] ?? []).map(({ rank, name, side, score, wins }, place) => ({ id: String(place), cells: [rank, name, side, score, wins].map(String) })));
    const tabs = tabRow("Kênh", TULA_LINES.map(([, name]) => ({ name })), (lane) => { this.lane = lane; this.draw(); });
    tabs.querySelectorAll("button").forEach((tab, lane) => { tab.ariaSelected = String(lane === this.lane); });
    tabs.classList.add("tula-lines");
    return [this.picture(1), tabsAt(tabs, 74, 75, [40, 40]), line(words, [408, 72, 36, 38], { align: "center", size: 30, bold: true, color: YELLOW }), grid.element];
  }
  private prizes(): readonly HTMLElement[] {
    return [this.picture(2), line("Nhận thưởng", [193, 75, 202, 36], { align: "center", size: 26, bold: true, color: YELLOW }), ...PRIZES.flatMap(([, x, y, left, top, call], index) => {
      const seen = this.gifts[index]!;
      return [at(hint(slot(seen.item), () => explain(seen)), x, y, 34, 34), press("Nhận thưởng", [left, top, 80, 23], "plain", () => this.session.sendOnly(call))];
    })];
  }
  private rules(): readonly HTMLElement[] {
    return [told(this.data!.rules, [5, 60, 577, 310]), press("Bắt Đầu", [259, 429, 70, 23], "plain", () => { this.close(); this.session.sendOnly("dotaGotoMap"); })];
  }
}
