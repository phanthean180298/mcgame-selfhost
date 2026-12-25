/** "Tiêu trừ khoái lạc" in the places of the original (TripleTownPanel): how it is played, and which group is ahead. */
import "./triplePanel.css";
import { placedOf, type TripleData } from "../game/triple.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { tripleData } from "./data.ts";
import { make } from "./dom.ts";
import { line, lines, press, tabsAt } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const NAME = "Tiêu trừ khoái lạc";
const YELLOW = "#ffe600";
const COLUMNS = [["Hạng", 0, 70], ["Tên nhóm trưởng", 70, 164], ["Số thành viên", 234, 96], ["Điểm thưởng", 330, 96]] as const;

export class TriplePanel {
  private box: HTMLElement | undefined;
  private data: TripleData | undefined;
  private isRank = false;
  private leader = "";
  private readonly page = make("div");

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.listen("onSyncRankList", (news) => { if (this.box && this.isRank) this.drawRank(news ?? null, this.leader); });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), "Chưa mở được sự kiện.");
  }
  private close(): void { dropWindow(this.box); this.box = undefined; }
  private async open(): Promise<void> {
    this.data ??= await tripleData();
    if (this.box) return;
    this.box = originalWindow(NAME, { width: 500, height: 430 }, () => this.close(), at(make("div", "well"), 10, 68, 480, 352),
      tabsAt(tabRow(NAME, [{ name: "Hướng dẫn" }, { name: "BXH" }], (index) => this.turn(index === 1)), 23, 44, [70, 70]), this.page);
    showWindow(this.ui, this.box);
    this.turn(false);
  }
  private turn(isRank: boolean): void {
    this.isRank = isRank;
    if (isRank) return void attempt(this.session, this.tell, this.loadRank(), "Chưa xem được bảng xếp hạng.");
    const rules = lines(this.data!.rules, [30, 100, 440, 288]);
    rules.classList.add("scroll");
    this.page.replaceChildren(line("Hướng dẫn", [0, 75, 500, 20], { align: "center", size: 15, color: YELLOW, tag: "h3" }), rules,
      press("Vào", [218, 392, 64, 24], "main", () => { this.close(); this.session.sendOnly("tripleTownEnter"); }));
  }
  private async loadRank(): Promise<void> {
    this.drawRank(null, "");
    const answer = await this.session.ask("tripleSyncRankList");
    this.leader = String(answer.leaderId ?? "");
    if (this.isRank) this.drawRank(answer.rankList ?? null, this.leader);
  }
  private drawRank(rows: Parameters<typeof placedOf>[0], leader: string): void {
    const groups = placedOf(rows);
    const own = groups.findIndex((one) => one.leader === leader);
    const list = at(make("div", "well scroll", ...groups.map(({ name, people, score }, index) => {
      return make("div", `place-row${index === own ? " own" : ""}`, ...[index + 1, name, people, score].map((words, column) => line(String(words), [COLUMNS[column]![1], 3, COLUMNS[column]![2], 18], { align: "center" })));
    })), 40, 116, 430, 250);
    this.page.replaceChildren(line("BXH Server", [0, 75, 500, 20], { align: "center", size: 15, color: YELLOW, tag: "h3" }),
      ...COLUMNS.map(([words, left, width]) => line(words, [40 + left, 96, width, 18], { align: "center", color: YELLOW })), list,
      line(`Xếp hạng：  ${own >= 0 ? own + 1 : "Chưa có"}`, [43, 380, 125, 20], { color: YELLOW }), line(`Điểm：  ${groups[own]?.score ?? 0}`, [180, 380, 150, 20], { color: YELLOW }),
      press("Nhận thưởng", [353, 376, 90, 24], "main", () => this.session.sendOnly("tripleTownTakeAward")));
  }
}
