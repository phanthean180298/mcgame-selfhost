/** "Trợ giúp" of the original, 600x400: chapters at the left with their text at the right, a search in the names, and the keys. */
import "./helpPanel.css";
import { chapterRows } from "./chapters.ts";
import { guides, type HelpPage } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { press, tabsAt, type Spot } from "./exact.ts";
import { Grid } from "./grid.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { isUpright, tabRow } from "./tables.ts";
import { showUiHelp } from "./uiHelp.ts";

const KEYS: readonly (readonly [key: string, words: string])[] = [
  ["C", "Mở/Đóng giao diện nhân vật"], ["W", "Mở/Đóng giao diện pet"], ["B", "Mở/Đóng giao diện túi đồ"], ["S", "Mở/Đóng giao diện kỹ năng"], ["Q", "Mở/Đóng giao diện nhiệm vụ"], ["K", "Mở/Đóng giao diện xã hội"],
  ["E", "Mở/Đóng giao diện bang hội"], ["R", "Mở/Đóng giao diện thành tựu"], ["F", "Bay/Xuống"], ["A", "Chọn mục tiêu giao đấu"], ["T", "Chọn mục tiêu lập nhóm"], ["X", "Chọn mục tiêu giao dịch"], ["D", "Chọn mục tiêu quan sát"],
  ["M/TAB", "Mở/Đóng giao diện bản đồ"], ["ESC", "Đóng giao diện hiện tại"], ["G", "Mở/Đóng giao diện chế tạo"], ["V", "Mở/Đóng giao diện luyện hóa"], ["P", "Mở/Đóng giao diện hệ thống"], ["I", "Mở/Đóng giao diện bảng xếp hạng"],
  ["H", "Mở/Đóng giao diện trợ giúp"], ["N", "Mở/Đóng giao diện shop"], ["Z", "Mở/Đóng giao diện cách chơi"], ["CTRL+↑", "Lên dòng chat trên"], ["CTRL+↓", "Xuống dòng chat dưới"],
  ["A (trạng thái chiến đấu)", "Tự động tấn công"], ["G (trạng thái chiến đấu)", "Chọn mục tiêu bắt"], ["D (trạng thái chiến đấu)", "Phòng ngự"], ["W (trạng thái chiến đấu)", "Mở/Đóng giao diện kỹ năng"],
  ["T (trạng thái chiến đấu)", "Mở/Đóng giao diện pet"], ["E (trạng thái chiến đấu)", "Mở/Đóng giao diện vật phẩm"],
];
const SITES = { gm: "Trang hỗ trợ của GM", guide: "Trang hướng dẫn tân thủ", forum: "Diễn đàn" } as const;
interface Places { readonly size: { readonly width: number; readonly height: number }; readonly page: Spot; readonly tree: Spot; readonly text: Spot; readonly word: Spot; readonly find: Spot; readonly found: Spot; readonly read: Spot; readonly keys: Spot; readonly tabs: readonly [left: number, top: number]; readonly forum: Spot }
const WIDE: Places = {
  size: { width: 600, height: 400 }, page: [15, 60, 570, 325], tree: [20, 68, 140, 309], text: [168, 68, 409, 309], word: [21, 69, 103, 22], find: [127, 65.5, 50, 23], found: [21, 94, 156, 287], read: [179, 70, 399, 310],
  keys: [23, 68, 554, 309], tabs: [25, 40], forum: [325, 35, 94, 22],
};
/** An upright phone has the text below the chapters, or its letters would be too small to read. */
const UPRIGHT: Places = {
  size: { width: 330, height: 580 }, page: [8, 60, 314, 505], tree: [13, 68, 304, 120], text: [13, 194, 304, 364], word: [13, 69, 200, 22], find: [220, 68, 50, 23], found: [13, 97, 304, 91], read: [13, 194, 304, 364],
  keys: [13, 68, 304, 490], tabs: [13, 40], forum: [221, 11, 72, 18],
};
const plainOf = (words: string): string => words.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
/** The rim and the scroll bar of the list of chapters. */
const TREE_RIM = 14;

export class HelpPanel {
  private box: HTMLElement | undefined;
  private pages: readonly HelpPage[] = [];
  private open = "";
  private chosen: HelpPage | undefined;
  private readonly tree = make("nav", "chapters rim");
  private readonly text = make("article", "help-text scroll");
  private readonly word = Object.assign(make("input"), { type: "text", ariaLabel: "Từ cần tìm", autocomplete: "off" } as const);
  private readonly page = make("div", "help-page");
  private places = WIDE;
  constructor(private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.tree.ariaLabel = "Mục lục";
    this.word.addEventListener("keydown", ({ key }) => { if (key === "Enter") this.find(); });
  }

  toggle(): void {
    if (this.box) return this.close();
    this.show();
  }
  /** Opens at the page with this number, where the links in other windows lead. */
  showAt(id: string): void {
    this.close();
    this.show(id);
  }
  private show(id = ""): void {
    this.places = isUpright() ? UPRIGHT : WIDE;
    const { size, page, tabs, forum } = this.places;
    /** These were web pages of the old publisher. */
    const shut = (site: string) => (): void => this.tell(`${site} hiện chưa có.`);
    const row = tabRow("Trợ giúp", [
      { name: "T.tin" }, { name: "Dò tìm" }, { name: "Ph.tắt" }, { name: "GM", shut: shut(SITES.gm) }, { name: "G.diện", opens: () => { this.close(); showUiHelp(this.ui); } }, { name: "Tân thủ", opens: shut(SITES.guide) },
    ], (index) => this.turn(index));
    const link = at(make("button", "help-link", "Vào diễn đàn"), ...forum);
    link.type = "button";
    link.addEventListener("click", shut(SITES.forum));
    this.box = originalWindow("Trợ giúp", size, () => this.close(), at(make("div", "well"), ...page), tabsAt(row, ...tabs, [46, 46, 46, 46, 46, 65]), link, this.page);
    this.box.classList.add("help");
    showWindow(this.ui, this.box);
    guides().then(({ help }) => {
      this.pages = help;
      const index = help.findIndex((page) => page.id === id);
      this.chosen = help[index] ?? this.chosen ?? help[0];
      if (index >= 0) this.open = help.slice(0, index).findLast(({ chapter }) => chapter)?.name ?? "";
      this.turn(0);
    }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
  private turn(index: number): void {
    const { places } = this;
    if (index === 2) {
      const width = (places.keys[2] - 18) / 2;
      const grid = new Grid("Phím tắt", places.keys, [["Phím tắt", width], ["Hướng dẫn", width]]);
      grid.fill(KEYS.map((cells) => ({ id: cells[0], cells })));
      return this.page.replaceChildren(grid.element);
    }
    const area = (spot: Spot): HTMLElement => at(make("div", "area", this.text), ...spot);
    if (index === 1) {
      this.page.replaceChildren(at(this.word, ...places.word), press("Tìm", places.find, "plain", () => this.find()), at(this.tree, ...places.found), area(places.read));
      this.list([]);
      this.read(undefined);
      return this.word.focus();
    }
    this.page.replaceChildren(at(this.tree, ...places.tree), area(places.text));
    this.drawTree();
    this.read(this.chosen);
  }
  private list(rows: Parameters<typeof chapterRows>[1]): void { this.tree.replaceChildren(...chapterRows(this.places.tree[2] - TREE_RIM, rows)); }
  private drawTree(): void {
    let chapter = "";
    this.list(this.pages.flatMap((page) => {
      const [name, isOn] = [page.name, page === this.chosen];
      const choose = (): void => { this.chosen = page; this.drawTree(); this.read(page); };
      if (!page.chapter) return chapter === this.open ? [{ name, isOn, isUnder: true, press: choose }] : [];
      chapter = name;
      if (page.lines.length > 0) return [{ name, isOn, press: () => { this.open = ""; choose(); } }];
      const isOpen = this.open === name;
      return [{ name, isOn: isOpen, isOpen, press: () => { this.open = isOpen ? "" : name; this.drawTree(); } }];
    }));
  }
  private read(page: HelpPage | undefined): void {
    this.text.replaceChildren(...(page?.lines ?? []).map(([words, heading]) => make(heading ? "h3" : "p", "", words)));
    this.text.scrollTop = 0;
  }
  /** As in the original only the names are searched. */
  private find(): void {
    const wanted = plainOf(this.word.value.trim());
    const found = this.pages.filter(({ name, lines }) => lines.length > 0 && plainOf(name).includes(wanted));
    const draw = (chosen?: HelpPage): void => {
      this.list(found.map((page) => ({ name: page.name, isOn: page === chosen, press: () => { this.chosen = page; draw(page); this.read(page); } })));
    };
    draw();
  }
}
