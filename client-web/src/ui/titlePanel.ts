/** "Danh hiệu" in the places of the original (TitleSelectPanel): the lasting titles and those with an end, what each gives, and which one is worn. */
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { listTitles, TitleKind, wearTitle, type Titles } from "../game/titles.ts";
import { attempt } from "./ask.ts";
import { stateFacts, titleTable } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, tabsAt } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const PAGES = [{ name: "Danh hiệu vĩnh viễn", kind: TitleKind.lasting, on: "Thiết lập", off: "Hủy danh hiệu", key: "t" }, { name: "Danh hiệu có thời hạn", kind: TitleKind.timed, on: "Hiển thị", off: "Hủy hiển thị", key: "actT" }] as const;

export class TitlePanel {
  private box: HTMLElement | undefined;
  private table: Titles = {};
  private lists: Readonly<Record<number, readonly number[]>> = {};
  private page = 0;
  private chosen = 0;
  private busy = false;
  private turn = 0;
  private readonly body = make("div");
  private readonly redraw = (): void => { void this.draw(); };
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    for (const call of ["onAddTitle", "onAddActTitle"]) session.listen(call, () => { if (this.box) void this.load(); });
  }

  toggle(): void {
    if (this.box) return this.close();
    [this.page, this.chosen] = [0, 0];
    this.box = originalWindow("Danh hiệu", { width: 260, height: 385 }, () => this.close(), at(make("div", "well"), 10, 62, 240, 308), tabsAt(tabRow("Danh hiệu", PAGES.map(({ name }) => ({ name })), (page) => { [this.page, this.chosen] = [page, 0]; this.redraw(); }), 14, 39, [114, 114]), at(this.body, 0, 0));
    this.session.selfChanged.add(this.redraw);
    showWindow(this.ui, this.box);
    void this.load();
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
    const { kind, on, off, key } = PAGES[this.page]!;
    const worn = numberOf(this.session.self, key);
    const all = (this.lists[kind] ?? []).filter((id) => this.table[id]);
    if (!all.includes(this.chosen)) this.chosen = all.includes(worn) ? worn : all[0] ?? 0;
    const title = this.table[this.chosen];
    const gives = title && title.state > 0 ? await stateFacts(title.state) : undefined;
    if (!this.box || turn !== this.turn) return;
    const rows = all.map((id) => {
      const leaf = Object.assign(make("button", "leaf", `${id === worn ? "✔ " : ""}${this.table[id]!.name}`), { type: "button" });
      if (id === this.chosen) leaf.ariaCurrent = "true";
      leaf.addEventListener("click", () => { this.chosen = id; this.redraw(); });
      return leaf;
    });
    const words = make("div", "scroll play-words", ...(title ? [make("b", "", "Giới thiệu"), make("p", "", title.words), make("b", "", "Thuộc tính"), make("p", "", gives?.words || "Không có")] : []));
    this.body.replaceChildren(at(make("div", "scroll play-pets", ...rows), 20, 70, 220, 140), ...(all.length === 0 ? [line("Bạn chưa có danh hiệu nào.", [20, 125, 220, 20], { align: "center" })] : []), at(make("div", "well"), 20, 218, 220, 104), at(words, 26, 222, 208, 96),
      this.act(on, 30, () => (this.chosen === worn ? this.tell("Danh hiệu này đang hiển thị.") : this.wear(kind, this.chosen))), this.act(off, 135, () => { if (this.chosen === worn) this.wear(kind); else this.tell("Danh hiệu này chưa được dùng."); }));
  }
  private act(words: string, left: number, act: () => void): HTMLElement {
    return Object.assign(press(words, [left, 332, 95, 23], "main", () => (this.chosen ? act() : this.tell("Vui lòng chọn 1 danh hiệu."))), { disabled: this.busy });
  }
  private wear(kind: number, id?: number): void {
    this.busy = true;
    void attempt(this.session, this.tell, wearTitle(this.session, kind, id).then((done) => { if (!done) this.tell("Chưa đổi được danh hiệu."); }), "Chưa đổi được danh hiệu.").finally(() => { this.busy = false; this.redraw(); });
  }
}
