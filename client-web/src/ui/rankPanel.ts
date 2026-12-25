/** The ranking in the places of the original: a row of boards, and fifty names each. */
import "./guidePanels.css";
import type { Dict } from "../game/battle.ts";
import type { Session } from "../game/session.ts";
import { number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { dropWindow, originalWindow, showWindow } from "./original.ts";
import { isUpright, tabRow, table } from "./tables.ts";

type Column = readonly [name: string, field: string];
interface Board { readonly name: string; readonly call: "rankGet" | "getCoupleRank"; readonly what: string | number; readonly columns: readonly Column[] }
const people = (name: string, what: string, value: string): Board => ({ name, call: "rankGet", what, columns: [["Tên", "name"], ["Bang", "guild"], [value, "value"]] });
const BOARDS: readonly Board[] = [
  people("Ch.tích", "expBattle", "Chiến tích"), people("Cấp", "exp", "Cấp"), people("Tài sản", "money", "Bạc"), people("Nhân khí", "pop", "Nhân khí"),
  { name: "Người yêu", call: "getCoupleRank", what: 0, columns: [["Chồng", "maleName"], ["Vợ", "femaleName"], ["Thân mật", "luxtime"], ["Ngày cưới", "time"]] },
  people("Th.tựu", "achPoint", "Điểm thành tựu"),
  { name: "Tầm bảo", call: "rankGet", what: "treasureHunt", columns: [["Tên", "name"], ["Giờ về đích", "time"]] },
];
/** The race through the mirage tells the moment somebody arrived, all other numbers are counts. */
const wordOf = (value: unknown, field: string): string => (typeof value !== "number" ? String(value ?? "") : field === "time" ? new Date(value).toLocaleTimeString("vi-VN") : number.format(value));

export class RankPanel {
  private box: HTMLElement | undefined;
  private turn = 0;
  private readonly list = make("div", "scroll list");
  constructor(private readonly session: Session, private readonly ui: HTMLElement) {}

  toggle(): void {
    if (this.box) return this.close();
    const tabs = tabRow("Bảng xếp hạng", BOARDS.map(({ name }) => ({ name })), (index) => void this.show(BOARDS[index]!));
    this.box = originalWindow("Xếp hạng", isUpright() ? { width: 330, height: 540 } : { width: 500, height: 390 }, () => this.close(), tabs, make("div", "area", this.list));
    this.box.classList.add("rank");
    showWindow(this.ui, this.box);
    void this.show(BOARDS[0]!);
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
  private async show({ call, what, columns }: Board): Promise<void> {
    const turn = ++this.turn;
    this.list.replaceChildren(make("p", "soft empty", "Đang tải..."));
    let shown: HTMLElement;
    try {
      const rows = await this.session.board(call, what);
      shown = rows.length === 0 ? make("p", "soft empty", "Chưa có ai trên bảng này.") : table(["Hạng", ...columns.map(([name]) => name)], rows.map((row, index) => this.lineOf(row, index, columns)));
    } catch (error) { shown = make("p", "soft empty", wordsOf(error)); }
    if (turn !== this.turn) return;
    this.list.replaceChildren(shown);
    this.list.scrollTop = 0;
  }
  private lineOf(row: Dict, index: number, columns: readonly Column[]): HTMLTableRowElement {
    const line = make("tr", "", make("td", "", String(index + 1)), ...columns.map(([, field]) => make("td", "", wordOf(row[field], field))));
    if (String(row.id) === this.session.me) line.ariaCurrent = "true";
    return line;
  }
}
