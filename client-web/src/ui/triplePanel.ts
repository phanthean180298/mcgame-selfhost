/** "Tiêu trừ khoái lạc" in the places of the original (TripleTownPanel): how it is played, and which group is ahead. */
import "./placeRow.css";
import { placedOf, type TripleData } from "../game/triple.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { coloured } from "./colouredWords.ts";
import { tripleData } from "./data.ts";
import { make } from "./dom.ts";
import { line, lines, press, tabsAt } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const NAME = "Tiêu trừ khoái lạc";
const [YELLOW, ORANGE] = ["#ffff00", "#ff9900"];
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
    this.box = originalWindow(NAME, { width: 500, height: 430 }, () => this.close(), at(make("div", "well"), 10, 67, 480, 325),
      tabsAt(tabRow(NAME, [{ name: "Hướng dẫn" }, { name: "BXH" }], (index) => this.turn(index === 1)), 23, 47, [60, 60]), this.page);
    showWindow(this.ui, this.box);
    this.turn(false);
  }
  private turn(isRank: boolean): void {
    this.isRank = isRank;
    if (isRank) return void attempt(this.session, this.tell, this.loadRank(), "Chưa xem được bảng xếp hạng.");
    const rules = lines(this.data!.rules, [35, 105, 445, 260]);
    rules.classList.add("scroll");
    this.page.replaceChildren(line("Hướng dẫn", [0, 75, 500, 23], { align: "center", size: 14, color: YELLOW, tag: "h3" }), rules,
      press("Vào", [220, 398, 60, 22], "plain", () => { this.close(); this.session.sendOnly("tripleTownEnter"); }));
  }
  private async loadRank(): Promise<void> {
    this.drawRank(null, "");
    const answer = await this.session.ask("tripleSyncRankList");
    this.leader = String(answer.leaderId ?? "");
    if (this.isRank) this.drawRank(answer.rankList ?? null, this.leader);
  }
  private own(name: string, value: string | number, left: number): HTMLElement {
    const words = line("", [left, 378, 125, 20]);
    words.replaceChildren(...coloured(`{${YELLOW}|${name}}  ${value}`));
    return words;
  }
  private drawRank(rows: Parameters<typeof placedOf>[0], leader: string): void {
    const groups = placedOf(rows);
    const own = groups.findIndex((one) => one.leader === leader);
    const list = at(make("div", "well scroll", ...groups.map(({ name, people, score }, index) => {
      return make("div", "place-row", ...[index + 1, name, people, score].map((words, column) => line(String(words), [COLUMNS[column]![1], 2, COLUMNS[column]![2], 18], { align: "center", ...(index % 2 === 1 ? { color: ORANGE } : {}) })));
    })), 40, 114, 430, 260);
    this.page.replaceChildren(line("BXH Server", [0, 75, 500, 23], { align: "center", size: 14, color: YELLOW, tag: "h3" }),
      ...COLUMNS.map(([words, left, width]) => line(words, [40 + left, 96, width, 18], { align: "center", color: YELLOW })), list,
      this.own("Xếp hạng：", own >= 0 ? own + 1 : "", 43), this.own("Điểm：", groups[own]?.score ?? "", 170),
      press("Nhận thưởng", [353, 378, 90, 22], "plain", () => this.session.sendOnly("tripleTownTakeAward")));
  }
}
