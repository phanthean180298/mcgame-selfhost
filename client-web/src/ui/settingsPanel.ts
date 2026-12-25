/** The settings in the places of the original. Music, picture quality and speed are left out, because this client has no choice there; what belongs to parts not built yet is grey. */
import "./guidePanels.css";
import { isOn, MOST_PEOPLE, viewOf } from "../game/options.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { make } from "./dom.ts";
import { button, panel } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow, tick } from "./original.ts";
import { isUpright } from "./tables.ts";

interface Choice { readonly key: string; readonly words: string; readonly first?: boolean }
const CHOICES: readonly Choice[] = [
  { key: "hc", words: "Ẩn nhân vật" }, { key: "hn", words: "Ẩn tên" }, { key: "achat", words: "Cho phép chat riêng", first: true }, { key: "dressHide", words: "Ẩn thời trang" },
];
const LATER = ["Cho phép giao dịch", "Cho phép mời nhóm", "Đóng hiệu ứng", "Hiệu ứng bay", "Ẩn danh hiệu VIP", "Ẩn cánh tạm thời"];
/** The original waits this long before it helps, so nobody uses it to run away. */
const HELP_WAIT = 20_000;

export class SettingsPanel {
  private box: HTMLElement | undefined;
  private draft: Readonly<Record<string, boolean>> = {};
  private waiting = false;
  private readonly choices = make("div", "choices");
  private readonly most = Object.assign(make("input"), { type: "number", min: "0", max: String(MOST_PEOPLE), step: "5", ariaLabel: "Số người chơi hiển thị tối đa" });
  /** The player may be put somewhere else on the map, which only the map can show. */
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly place: (x: number, y: number) => void, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    const { settings } = this.session;
    this.draft = Object.fromEntries(CHOICES.map(({ key, first }) => [key, isOn(settings[key], first)]));
    this.most.value = String(viewOf(settings).most);
    const upright = isUpright();
    const well = make("div", "well", this.choices, make("label", "most", "Số người chơi hiển thị tối đa", this.most));
    const [left, down] = upright ? [30, 300] : [321, 40];
    const presses = [
      button("Đăng nhập", "plain", () => this.leave()), button("Tự cứu", "plain", () => this.help()),
      button("Lưu", "main", () => void this.save()), button("OK", "main", () => void this.save().then((saved) => { if (saved) this.close(); })),
    ];
    const places = upright ? [[0, 0], [140, 0], [0, 35], [140, 35]] as const : [[0, 0], [0, 35], [0, 175], [0, 210]] as const;
    presses.forEach((element, index) => at(element, left + places[index]![0], down + places[index]![1], upright ? 120 : 83));
    this.box = originalWindow("Hệ thống", upright ? { width: 320, height: 385 } : { width: 420, height: 302 }, () => this.close(), at(well, 15, 40, upright ? 290 : 296, 245), ...presses);
    this.box.classList.add("settings");
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
  private draw(): void {
    const boxes = CHOICES.map(({ key, words }) => tick(words, this.draft[key]!, () => { this.draft = { ...this.draft, [key]: !this.draft[key] }; this.draw(); }));
    const focused = [...this.choices.children].indexOf(document.activeElement!);
    this.choices.replaceChildren(...boxes, ...LATER.map((words) => Object.assign(tick(words, false, () => undefined), { disabled: true, title: "Phần này chưa có trong bản mới" })));
    boxes[focused]?.focus();
  }
  /** Only what changed is sent. */
  private async save(): Promise<boolean> {
    const { settings } = this.session;
    if (!this.most.reportValidity()) return false;
    const changed = CHOICES.filter(({ key, first }) => isOn(settings[key], first) !== this.draft[key]).map(({ key }) => [key, this.draft[key]!] as const);
    const most = Number(this.most.value || MOST_PEOPLE);
    const changes = Object.fromEntries([...changed, ...(most === viewOf(settings).most ? [] : [["maxView", most] as const])]);
    if (Object.keys(changes).length === 0) return true;
    let saved = false;
    await attempt(this.session, this.tell, this.session.setOptions(changes).then(() => { saved = true; }), "Chưa lưu được thiết lập.");
    if (saved) this.tell("Đã lưu thiết lập.");
    return saved;
  }
  private leave(): void {
    this.ask("Về màn hình đăng nhập?", "Bạn sẽ rời khỏi game và cần đăng nhập lại.", "Rời đi", () => location.reload());
  }
  private help(): void {
    if (this.waiting) return this.tell("Hãy đợi một chút, bạn sắp được đưa ra.");
    this.ask("Tự cứu", "Dùng khi bị kẹt không đi được trên bản đồ. Sau 20 giây bạn sẽ được đưa đến chỗ đi được. Không dùng được khi đang chiến đấu.", "Đồng ý", () => {
      this.waiting = true;
      this.close();
      this.tell("Sau 20 giây sẽ chuyển bạn đến vị trí có thể di chuyển, vui lòng chờ.");
      setTimeout(() => void attempt(this.session, this.tell, this.session.freeMe().then(([x, y]) => this.place(x, y)), "Chưa tự cứu được. Hãy thử lại khi không chiến đấu.").then(() => { this.waiting = false; }), HELP_WAIT);
    });
  }
  private ask(title: string, words: string, yes: string, done: () => void): void {
    const box = panel(title, () => box.remove(), make("p", "", words), make("div", "row", button("Thôi", "plain", () => box.remove()), button(yes, "main", () => { box.remove(); done(); })));
    this.ui.append(box);
    box.querySelector<HTMLButtonElement>(".btn")?.focus();
  }
}
