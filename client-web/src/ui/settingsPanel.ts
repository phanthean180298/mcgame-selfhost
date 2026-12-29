/** "Hệ thống" of the original, 420x302: every box in its place. A box works at once and is kept with "Lưu" or "OK". */
import "./settingsPanel.css";
import { isOn, pictureKept, PICTURES, type Picture } from "../game/options.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import type { ChatConfigPanel } from "./chatConfigPanel.ts";
import { make } from "./dom.ts";
import { box, press, type Spot } from "./exact.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { waitBox } from "./waitBox.ts";

interface Choice { readonly key: string; readonly words: string; readonly spot: Spot; readonly first?: boolean; readonly tip?: string }
const CHOICES: readonly Choice[] = [
  { key: "am", words: "Mở nhạc", spot: [10, 10, 70, 22], first: true },
  { key: "battleStExpan", words: "Triển khai nhanh\ntrong chiến đấu", spot: [10, 27, 130, 22] },
  { key: "achat", words: "Cho phép chat riêng", spot: [10, 44, 133, 22], first: true },
  { key: "at", words: "Cho phép giao dịch", spot: [10, 61, 127, 22], first: true },
  { key: "ag", words: "Cho phép mời nhóm", spot: [10, 78, 133, 22], first: true },
  { key: "cf", words: "Tốc độ game", spot: [10, 95, 95, 22], tip: "Sau khi chọn game sẽ chạy mượt hơn, tuy nhiên hiệu ứng đồ họa sẽ kém đi." },
  { key: "ac", words: "Nhân vật ở giữa", spot: [142, 10, 110, 22], first: true },
  { key: "hc", words: "Ẩn nhân vật", spot: [142, 27, 90, 22] },
  { key: "hn", words: "Ẩn tên", spot: [142, 44, 60, 22] },
  { key: "he", words: "Đóng hiệu ứng", spot: [142, 61, 104, 22] },
  { key: "hm", words: "Đóng mẫu", spot: [142, 78, 81, 22] },
  { key: "dressHide", words: "Ẩn thời trang", spot: [142, 95, 95, 22] },
  { key: "sjan", words: "Chất lượng ảnh:", spot: [10, 129, 115, 22], tip: "Chọn ô này để ẩn nút Lên cấp." },
  { key: "flyEffect", words: "Hiệu ứng bay", spot: [142, 147, 96, 22], first: true },
  { key: "hpmf", words: "Ẩn danh hiệu VIP", spot: [142, 167, 110, 22] },
  { key: "wingHide", words: "Ẩn cánh tạm thời", spot: [142, 187, 110, 22] },
];
const PICTURE_WORDS: Readonly<Record<Picture, string>> = { HIGH: "Cao", MEDIUM: "Vừa", LOW: "Thấp" };
const RESCUE = "Dùng khi kẹt không thể di chuyển trên bản đồ, chức năng này sau 20 giây sẽ chuyển bạn đến vị trí có thể di chuyển.";
const IN_FIGHT = "Không thể thực hiện thao tác này khi đang chiến đấu.";
/** The original waits this long before it helps, so nobody uses it to run away. */
const HELP_WAIT = 20;

/** What the settings change outside their window. */
export interface Outside {
  /** The player may be put somewhere else on the map, which only the map can show. */
  place(x: number, y: number): void;
  tell(words: string): void;
  fights(): void;
  isFighting(): boolean;
  picture(kind: Picture): void;
  /** Back to the choice of characters, or to the sign-in. */
  leave(to: "heroes" | "signIn"): void;
}

export class SettingsPanel {
  private box: HTMLElement | undefined;
  /** What was changed and not kept yet. */
  private changes: Readonly<Record<string, boolean>> = {};
  private waiting = false;
  private readonly choices = make("div", "area");
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly chat: ChatConfigPanel, private readonly outside: Outside) {}

  toggle(): void {
    if (this.box) return this.close();
    const right = (words: string, top: number, act: () => void): HTMLButtonElement => press(words, [321, top, 83, 23], "plain", act);
    const { leave, fights } = this.outside;
    this.box = originalWindow("Hệ thống", { width: 420, height: 302 }, () => this.close(),
      at(this.choices, 15, 40, 252.5, 209),
      right("Đăng nhập", 40, () => leave("signIn")), right("Nhân vật", 75, () => leave("heroes")), right("Thiết lập chat", 110, () => this.chat.show()),
      hint(right("Tín hiệu", 145, () => this.help()), RESCUE), right("Lưu", 220, () => void this.save()), right("OK", 259, () => void this.save().then((saved) => { if (saved) this.close(); })),
      press("Chiến đấu", [15, 259, 79, 23], "plain", fights));
    this.box.classList.add("settings");
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
  private draw(): void {
    const { settings } = this.session;
    const focused = [...this.choices.children].indexOf(document.activeElement!);
    const boxes = CHOICES.map(({ key, words, spot, first, tip }) => {
      const isChosen = isOn(settings[key], first);
      const element = box(words, spot, isChosen, () => this.change(key, !isChosen));
      element.dataset.key = key;
      return tip ? hint(element, tip) : element;
    });
    const picture = pictureKept();
    const pictures = PICTURES.map((kind, index) => {
      const element = box(PICTURE_WORDS[kind], [10, 147 + index * 20, 52, 22], kind === picture, () => { this.outside.picture(kind); this.draw(); });
      element.role = "radio";
      element.ariaChecked = String(kind === picture);
      element.removeAttribute("aria-pressed");
      return element;
    });
    this.choices.replaceChildren(...boxes, ...pictures, at(make("i", "rule"), 10, 123, 232.5, 2));
    (this.choices.children[focused] as HTMLElement | undefined)?.focus();
  }
  private change(key: string, on: boolean): void {
    this.changes = { ...this.changes, [key]: on };
    this.session.tryOptions({ [key]: on });
    this.draw();
  }
  /** Only what changed is sent. */
  private async save(): Promise<boolean> {
    const { changes } = this;
    if (Object.keys(changes).length === 0) return true;
    this.changes = {};
    let saved = false;
    await attempt(this.session, this.outside.tell, this.session.setOptions(changes).then(() => { saved = true; }), "Chưa lưu được thiết lập.");
    if (!saved) this.changes = { ...changes, ...this.changes };
    return saved;
  }
  private help(): void {
    const { tell, place, isFighting } = this.outside;
    if (this.waiting) return;
    if (isFighting()) return tell(IN_FIGHT);
    askBox(this.ui, "Tín hiệu", "Chức năng này sau 20 giây sẽ chuyển bạn đến vị trí có thể di chuyển trên bản đồ, xác nhận tự cứu?", () => {
      this.waiting = true;
      waitBox(this.ui, "Sau 20 giây sẽ chuyển bạn đến vị trí có thể di chuyển, vui lòng chờ", HELP_WAIT, () => {
        this.waiting = false;
        if (isFighting()) return tell(IN_FIGHT);
        void attempt(this.session, tell, this.session.freeMe().then(([x, y]) => place(x, y)), IN_FIGHT);
      });
    });
  }
}
