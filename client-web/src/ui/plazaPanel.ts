/** "Quảng Trường Kỳ Thạch" in the places of the original (HulaPanel): the rules with the way to the hall, the points of the own team and the ranks. */
import "./placeRow.css";
import { placedTeams, plazaOf, type Placed, type Plaza, type PlazaData } from "../game/plaza.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { number, plazaData } from "./data.ts";
import { make } from "./dom.ts";
import { line, lines, press, tabsAt } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import type { PlazaField } from "./plazaField.ts";
import { tabRow } from "./tables.ts";

const NAME = "Quảng Trường Kỳ Thạch";
const YELLOW = "#ffff00";
const COLUMNS = [["Hạng", 0, 86], ["Nhóm trưởng", 86, 321], ["Tổng điểm", 407, 107]] as const;
const [HALL, BATTLE] = [0, 1];

export class PlazaPanel {
  private box: HTMLElement | undefined;
  private data: PlazaData | undefined;
  private ranks: readonly Placed[] = [];
  private asked: Plaza | undefined;
  private page = HALL;
  private readonly body = make("div");

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly field: PlazaField, private readonly isThere: () => boolean, private readonly tell: (words: string) => void) {
    field.onChange = () => { if (this.box && this.page === BATTLE) this.draw(); };
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), "Chưa mở được sự kiện.");
  }
  private close(): void { dropWindow(this.box); this.box = undefined; }
  private async open(): Promise<void> {
    this.data ??= await plazaData();
    if (this.box) return;
    [this.page, this.ranks, this.asked] = [HALL, [], undefined];
    const shut = this.isThere() ? {} : { shut: () => this.tell("Chỉ xem được khi đang ở trong khu vực thi đấu.") };
    this.box = originalWindow(NAME, { width: 545, height: 405 }, () => this.close(), tabsAt(tabRow(NAME, [{ name: "Đại sảnh" }, { name: "Sự kiện", ...shut }, { name: "Bảng xếp hạng" }], (index) => { this.page = index; this.draw(); }), 25, 38, [68, 68, 91]), this.body);
    showWindow(this.ui, this.box);
    this.draw();
    const answer = await this.session.ask("hulaGetRankData");
    this.ranks = placedTeams(answer.rank);
    this.asked = answer.info ? plazaOf(answer.info) : undefined;
    this.draw();
  }
  private draw(): void {
    if (!this.box) return;
    this.body.replaceChildren(...[() => this.hall(), () => this.battle(), () => this.ranking()][this.page]!());
  }
  private hall(): readonly HTMLElement[] {
    const words = lines(this.data!.rules, [20, 74, 505, 282]);
    words.classList.add("scroll");
    return [at(make("div", "well"), 5, 60, 535, 306), words, press("Đến đại sảnh", [228, 371, 90, 23], "plain", () => { this.close(); this.session.sendOnly("hulaEntraHole"); })];
  }
  private battle(): readonly HTMLElement[] {
    const plaza = this.field.standing ?? this.asked;
    const { total, beaten, chained, longest } = plaza?.points ?? { total: 0, beaten: 0, chained: 0, longest: 0 };
    const facts = [["Điểm tiêu diệt", beaten], ["Điểm liên kích", chained], ["Liên kích tối đa", longest], ["Tổng điểm", total]] as const;
    const leader = plaza?.members.find(({ id }) => id === plaza.leader)?.name ?? "";
    const others = plaza?.members.filter(({ id }) => id !== plaza.leader).map(({ name }) => name).join("\n") ?? "";
    return [at(make("div", "well"), 8, 60, 530, 310), at(Object.assign(make("img"), { src: `/art/icons/${this.data!.picture}`, alt: "" }), 10, 63, 526, 305), line("Chiến cuộc", [8, 72, 530, 38], { align: "center", size: 26, color: YELLOW, tag: "h3" }),
      ...facts.flatMap(([words, amount], index) => [line(words, [33 + index * 130, 120, 100, 20], { align: "center", color: YELLOW }), line(number.format(amount), [33 + index * 130, 150, 100, 20], { align: "center", size: 14 })]),
      line("Nhóm trưởng", [36, 228, 100, 20], { color: YELLOW }), line(leader, [144, 228, 320, 20]), line("Thành viên", [36, 258, 100, 20], { color: YELLOW }), lines(others, [144, 258, 320, 80])];
  }
  private ranking(): readonly HTMLElement[] {
    const rows = this.ranks.map(({ rank, leader, score }) => make("div", "place-row", ...[rank, leader, number.format(score)].map((words, column) => line(String(words), [COLUMNS[column]![1], 3, COLUMNS[column]![2], 18], { align: "center" }))));
    return [at(make("div", "well"), 8, 60, 530, 310), line("Bảng Xếp Hạng", [8, 70, 530, 38], { align: "center", size: 26, color: YELLOW, tag: "h3" }),
      ...COLUMNS.map(([words, left, width]) => line(words, [16 + left, 113, width, 20], { align: "center", color: YELLOW, size: 13 })), at(make("div", "scroll", ...rows), 16, 136, 514, 226)];
  }
}
