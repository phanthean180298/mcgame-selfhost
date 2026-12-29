/** "Danh hiệu" in the places of the original (TitleSelectPanel): the lasting titles and those with an end, what each gives, and which one is worn. */
import "./titlePanel.css";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { listTitles, TitleKind, wearTitle, type Titles } from "../game/titles.ts";
import { attempt, showBox } from "./ask.ts";
import { stateFacts, titleTable } from "./data.ts";
import { make } from "./dom.ts";
import { press, tabsAt } from "./exact.ts";
import { Grid } from "./grid.ts";
import isOff from "./original/titleoff.webp";
import isOn from "./original/titleon.webp";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

/** The words of the two pages with the places of their buttons. */
const PAGES = [
  { name: "Danh hiệu vĩnh viễn", kind: TitleKind.lasting, key: "t", on: "Thiết lập danh hiệu", off: "Hủy danh hiệu hiện tại", left: 30, width: 95 },
  { name: "Danh hiệu có thời hạn", kind: TitleKind.timed, key: "actT", on: "Hiển thị danh hiệu", off: "Hủy hiển thị", left: 45, width: 80 },
] as const;
const [ABOUT, GIVES, NOTHING] = ["Giới Thiệu Danh Hiệu", "Thuộc Tính Danh Hiệu", "Không"];
const [CHOOSE_ONE, IS_WORN] = ["Vui lòng chọn 1 danh hiệu", "Danh hiệu này đang hiển thị"];

export class TitlePanel {
  private box: HTMLElement | undefined;
  private table: Titles = {};
  private lists: Readonly<Record<number, readonly number[]>> = {};
  private page = 0;
  private busy = false;
  private turn = 0;
  private readonly body = make("div");
  private readonly list = new Grid("Danh hiệu", [20, 70, 220, 140], [["", 218]], () => this.redraw());
  private readonly redraw = (): void => { void this.draw(); };
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    for (const call of ["onAddTitle", "onAddActTitle"]) session.listen(call, () => { if (this.box) void this.load(); });
  }

  toggle(): void {
    if (this.box) return this.close();
    this.show(0);
    this.list.element.classList.add("rim");
    this.box = originalWindow("Danh hiệu", { width: 260, height: 385 }, () => this.close(), at(make("div", "well"), 10, 60, 240, 305), tabsAt(tabRow("Danh hiệu", PAGES.map(({ name }) => ({ name })), (page) => this.show(page)), 14, 39, [114, 114]), at(this.body, 0, 0));
    this.session.selfChanged.add(this.redraw);
    showWindow(this.ui, this.box);
    void this.load();
  }
  private show(page: number): void {
    [this.page, this.list.chosen] = [page, ""];
    this.redraw();
  }
  private close(): void {
    this.session.selfChanged.delete(this.redraw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private load(): Promise<void> {
    return attempt(this.session, this.tell, Promise.all([titleTable(), listTitles(this.session)]).then(([table, { lasting, timed }]) => { this.table = table; this.lists = { [TitleKind.lasting]: lasting, [TitleKind.timed]: timed }; this.redraw(); }), "Chưa tải được danh hiệu.");
  }
  private async draw(): Promise<void> {
    const turn = ++this.turn;
    const { kind, on, off, key, left, width } = PAGES[this.page]!;
    const worn = numberOf(this.session.self, key);
    const all = (this.lists[kind] ?? []).filter((id) => this.table[id]);
    const chosen = all.find((id) => String(id) === this.list.chosen);
    const title = chosen === undefined ? undefined : this.table[chosen];
    const gives = title && title.state > 0 ? await stateFacts(title.state) : undefined;
    if (!this.box || turn !== this.turn) return;
    this.list.fill(all.map((id) => ({ id: String(id), cells: [make("span", "", Object.assign(make("img", "title-mark"), { src: id === worn ? isOn : isOff, alt: id === worn ? "Đang dùng" : "" }), this.table[id]!.name)] })));
    const words = make("p", "scroll area title-words", ...(title ? [make("b", "", ABOUT), `\n${title.words}\n\n`, make("b", "", GIVES), `\n${gives?.words || NOTHING}`] : []));
    this.body.replaceChildren(this.list.element, at(words, 20, 220, 220, 96), this.act(on, left, width, () => this.wear(kind, chosen, worn)), this.act(off, 135, width, () => this.takeOff(kind, chosen, worn)));
  }
  private act(words: string, left: number, width: number, act: () => void): HTMLElement {
    return Object.assign(press(words, [left, 332, width, 23], "plain", act), { disabled: this.busy });
  }
  /** As in the original only the page of titles with an end tells what is wrong. */
  private wear(kind: number, chosen: number | undefined, worn: number): void {
    if (chosen !== undefined && (kind === TitleKind.lasting || chosen !== worn)) return this.send(kind, chosen);
    if (kind === TitleKind.timed) showBox(this.ui, "", chosen === undefined ? CHOOSE_ONE : IS_WORN);
  }
  private takeOff(kind: number, chosen: number | undefined, worn: number): void {
    if (chosen !== undefined && (kind === TitleKind.lasting || chosen === worn)) return this.send(kind);
    if (kind === TitleKind.timed && chosen === undefined) showBox(this.ui, "", CHOOSE_ONE);
  }
  private send(kind: number, id?: number): void {
    this.busy = true;
    void attempt(this.session, this.tell, wearTitle(this.session, kind, id).then((done) => { if (!done) this.tell("Chưa đổi được danh hiệu."); }), "Chưa đổi được danh hiệu.").finally(() => { this.busy = false; this.redraw(); });
  }
}
