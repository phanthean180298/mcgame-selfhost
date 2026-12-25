/** The help window in the places of the original: chapters at the left, the text at the right, a search and the keys. */
import "./guidePanels.css";
import { guides, type HelpPage } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { dropWindow, originalWindow, showWindow } from "./original.ts";
import { showUiHelp } from "./uiHelp.ts";
import { isUpright, tabRow, table } from "./tables.ts";

/** Only the keys this client really has. */
const KEYS: readonly (readonly [key: string, words: string])[] = [
  ["Enter", "Bắt đầu gõ lời chat"], ["Esc", "Đóng tất cả giao diện đang mở"],
  ["B", "Túi đồ"], ["C", "Nhân vật"], ["W", "Pet"], ["S", "Kỹ năng"], ["Q", "Nhiệm vụ"], ["T", "Nhóm"], ["K", "Bạn bè"], ["E", "Bang hội"], ["N", "Shop"],
  ["M hoặc Tab", "Bản đồ thế giới"], ["`", "Bản đồ khu vực"], ["I", "Bảng xếp hạng"], ["R", "Thành tựu"], ["G", "Chế tạo"], ["V", "Luyện hóa"], ["F", "Bay hoặc xuống"],
  ["A", "Chọn mục tiêu giao đấu"], ["D", "Chọn mục tiêu quan sát"], ["X", "Chọn mục tiêu giao dịch"], ["Ctrl + ↑ ↓", "Cuộn dòng chat lên, xuống"], ["Z", "Cách chơi đề nghị"], ["P", "Thiết lập"], ["H", "Trợ giúp"], ["0 đến 9", "Dùng ô trên thanh phím tắt"],
  ["A", "Trong trận: bật, tắt tự động đánh"], ["D", "Trong trận: phòng ngự"], ["G", "Trong trận: bắt pet"], ["W hoặc S", "Trong trận: kỹ năng"], ["T", "Trong trận: đổi pet"], ["E", "Trong trận: dùng vật phẩm"],
  ["← →", "Chuyển sang tab bên cạnh, khi đang chọn một tab"], ["Nhấp đúp", "Trong túi đồ: dùng hoặc mặc món đồ"], ["Ctrl + nhấp đúp", "Khi mở cửa hàng: bán món đồ trong túi"],
];
const plainOf = (words: string): string => words.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

export class HelpPanel {
  private box: HTMLElement | undefined;
  private pages: readonly HelpPage[] = [];
  private open = "";
  private chosen: HelpPage | undefined;
  private readonly tree = make("nav", "scroll tree");
  private readonly text = make("article", "scroll text");
  private readonly word = Object.assign(make("input"), { type: "search", placeholder: "Từ cần tìm", ariaLabel: "Từ cần tìm", autocomplete: "off" } as const);
  private body = make("div", "well");
  constructor(private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.tree.ariaLabel = "Mục lục";
    this.word.addEventListener("input", () => this.find());
  }

  toggle(): void {
    if (this.box) return this.close();
    /** Both were pages on the web site of the old publisher. */
    const shut = (name: string, page: string) => ({ name, shut: () => this.tell(`${page} là một trang web riêng, hiện chưa có.`) });
    const tabs = tabRow("Trợ giúp", [{ name: "T.tin" }, { name: "Dò tìm" }, { name: "Ph.tắt" }, shut("GM", "Trung tâm hỗ trợ GM"), { name: "G.diện", opens: () => { this.close(); showUiHelp(this.ui); } }, shut("Tân thủ", "Hướng dẫn tân thủ")], (index) => this.show(index));
    this.box = originalWindow("Trợ giúp", isUpright() ? { width: 330, height: 560 } : { width: 600, height: 400 }, () => this.close(), tabs, this.body);
    this.box.classList.add("help");
    showWindow(this.ui, this.box);
    guides().then(({ help }) => { this.pages = help; this.chosen ??= help[0]; this.show(0); }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
  private show(index: number): void {
    this.body.classList.toggle("one", index === 2);
    if (index === 2) return this.body.replaceChildren(make("div", "scroll list", table(["Phím", "Tác dụng"], KEYS.map((row) => make("tr", "", ...row.map((words) => make("td", "", words)))))));
    this.body.replaceChildren(index === 1 ? make("div", "find", this.word, this.tree) : this.tree, make("div", "area", this.text));
    if (index === 1) { this.find(); this.word.focus(); } else { this.drawTree(); this.read(this.chosen); }
  }
  private lineOf(page: HelpPage, press: () => void, kind = ""): HTMLButtonElement {
    const line = make("button", `leaf ${kind}`, page.name);
    line.type = "button";
    if (page === this.chosen) line.ariaCurrent = "page";
    line.addEventListener("click", press);
    return line;
  }
  private drawTree(): void {
    let chapter = "";
    this.tree.replaceChildren(...this.pages.flatMap((page) => {
      const choose = (): void => { this.chosen = page; this.drawTree(); this.read(page); };
      if (!page.chapter) return chapter === this.open ? [this.lineOf(page, choose, "under")] : [];
      chapter = page.name;
      if (page.lines.length > 0) return [this.lineOf(page, choose)];
      const isOpen = this.open === page.name;
      const line = this.lineOf(page, () => { this.open = isOpen ? "" : page.name; this.drawTree(); }, "chapter");
      line.ariaExpanded = String(isOpen);
      return [line];
    }));
  }
  private read(page: HelpPage | undefined): void {
    if (!page) return this.text.replaceChildren(make("p", "soft", "Không có mục nào."));
    const own = page.lines[0]?.[0] === page.name;
    this.text.replaceChildren(make("h3", "", page.name), ...page.lines.slice(own ? 1 : 0).map(([words, heading]) => make(heading ? "h3" : "p", "", words)));
    this.text.scrollTop = 0;
  }
  private find(): void {
    const wanted = plainOf(this.word.value.trim());
    const found = this.pages.filter(({ name, lines }) => lines.length > 0 && (plainOf(name).includes(wanted) || lines.some(([words]) => plainOf(words).includes(wanted))));
    if (!this.chosen || !found.includes(this.chosen)) this.chosen = found[0];
    this.tree.replaceChildren(...found.map((page) => this.lineOf(page, () => { this.chosen = page; this.find(); })));
    this.read(this.chosen);
    this.chosen ??= this.pages[0];
  }
}
