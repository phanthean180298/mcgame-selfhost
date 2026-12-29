/** The wedding hall in the places of the original (WeddingBookPanel): who booked when, the own booking, and the vows. The elder's menu opens it. */
import "./marriagePanel.css";
import { channels, type Channel } from "../game/channels.ts";
import { hallsOf, newsOf, soonest, timeOf, vow, type Hall } from "../game/marriage.ts";
import type { Session } from "../game/session.ts";
import { askBox, choiceInput } from "./ask.ts";
import { coloured } from "./colouredWords.ts";
import { make } from "./dom.ts";
import { box, line, press, stepper } from "./exact.ts";
import { Grid } from "./grid.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const NAME = "Đặt trước lễ đường";
/** The original takes no wedding after 22 o'clock. */
const [LAST_HOUR, LAST_MINUTE] = [22, 59];
const INVITED_RULE = "Đánh dấu: Chỉ có người chơi có thiệp mời của bạn mới có thể vào lễ đường.\nKhông chọn: Tất cả người chơi đều có thể vào lễ đường.";
interface Form { readonly line: number; readonly hour: number; readonly minute: number; readonly invited: boolean }
const formAt = (when: Date, channel: number, invited: boolean): Form => ({ line: channel, hour: Math.min(LAST_HOUR, when.getHours()), minute: when.getMinutes(), invited });

export class WeddingPanel {
  private box: HTMLElement | undefined;
  private halls: readonly Hall[] = [];
  private lines: readonly Channel[] = [];
  private form: Form = { line: 0, hour: 0, minute: 0, invited: false };
  private readonly body = make("div");
  private readonly grid = new Grid("Lễ đường đã đặt", [18, 48, 364, 229], [["Kênh đang ở", 105.5], ["Người đặt trước", 113.5], ["Thời gian đặt trước", 85], ["", 60]]);

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly hear: (words: string) => void) {
    this.grid.element.classList.add("middle");
    session.listen("onInitBookList", (rows) => { this.halls = hallsOf(rows ?? null, session.me); void this.show(); });
    session.listen("onSysEvent", (value) => { const words = newsOf(value ?? null); if (words) this.hear(words); });
    session.listen("onChangeRingMale", (name) => this.ask(String(name), true));
    session.listen("onChangeRingFemale", (name) => this.ask(String(name), false));
  }
  private ask(other: string, isGroom: boolean): void {
    askBox(this.ui, "", coloured(vow(String(this.session.self.name ?? ""), other, isGroom)), () => this.session.sendOnly("changeRing"));
  }
  private get own(): Hall | undefined { return this.halls.find(({ isOwn }) => isOwn); }
  private async show(): Promise<void> {
    if (this.lines.length === 0) this.lines = await channels(this.session).catch(() => []);
    const { own } = this;
    this.form = own ? formAt(new Date(own.at), own.line, own.invited) : formAt(soonest(Date.now()), this.session.channel - 1, false);
    if (!this.box) {
      this.box = originalWindow(NAME, { width: 400, height: 370 }, () => this.close(), at(make("div", "well"), 10, 40, 380, 245), at(make("div", "well"), 10, 290, 380, 60), this.grid.element, this.body);
      this.box.classList.add("marriage");
      showWindow(this.ui, this.box);
    }
    this.grid.fill(this.halls.map((hall) => ({ id: hall.host, cells: [this.nameOf(hall.line), hall.couple, timeOf(hall.at), this.door(hall)] })));
    this.draw();
  }
  private close(): void { dropWindow(this.box); this.box = undefined; }
  private nameOf(line: number): string { return this.lines.find(({ id }) => id === line)?.name.replace(/ \(.*$/, "") ?? `Kênh ${line + 1}`; }
  private door(hall: Hall): HTMLElement {
    const door = press("Vào lễ đường", [0, 0, 58, 19], "pay", () => this.session.sendOnly("enterWeddingHall", Number(hall.host)));
    door.style.position = "static";
    return door;
  }
  private set(change: Partial<Form>): void { this.form = { ...this.form, ...change }; }
  /** The own booking stands in the same fields, which rest until it is taken back. */
  private draw(): void {
    const { own, form } = this;
    const open = this.lines.filter(({ id, fullness }) => id === own?.line || (fullness !== "closed" && fullness !== "auction" && fullness !== "guild"));
    const choice = choiceInput("Kênh", open.map(({ id }) => [String(id), this.nameOf(id)] as const));
    choice.value = String(form.line);
    if (choice.selectedIndex < 0 && choice.options.length > 0) { choice.selectedIndex = 0; this.set({ line: Number(choice.value) }); }
    choice.addEventListener("change", () => this.set({ line: Number(choice.value) }));
    const fields = make("fieldset", "wedding-fields", hint(box("Dùng thiệp mời", [290, 294, 98, 20], form.invited, () => { this.set({ invited: !this.form.invited }); this.draw(); }, 12, "#1deefb"), INVITED_RULE),
      at(choice, 52, 315, 95, 27), stepper([155, 318, 57, 22], "Giờ", form.hour, LAST_HOUR, (hour) => this.set({ hour })), stepper([235, 318, 57, 22], "Phút", form.minute, LAST_MINUTE, (minute) => this.set({ minute })));
    fields.disabled = own !== undefined;
    this.body.replaceChildren(line("Đặt trước", [172, 295, 60, 20]), line("kênh", [23, 320, 30, 21]), line("giờ", [214, 320, 24, 20]), line("phút", [294, 320, 28, 20]), fields,
      own ? press("Hủy đặt trước", [320, 317, 64, 23], "plain", () => askBox(this.ui, "", "Bạn xác nhận hủy?", () => this.session.sendOnly("cancelWeddingHall"))) : press(NAME, [320, 317, 64, 23], "plain", () => this.book()));
  }
  private book(): void {
    const { line: channel, hour, minute, invited } = this.form;
    askBox(this.ui, "", `Thông báo：${this.nameOf(channel)},${hour}giờ ${minute}phút sẽ mở,\nsố bạc cần cho lễ đường là 299 vạn cho Lễ Cưới Thông Thường, 399 vạn cho Lễ Cưới Cao Cấp, 500 vạn cho Lễ Cưới Quý Giá, xin vui lòng xác nhận!`,
      () => this.session.sendOnly("bookWeddingHall", { line: channel, hour, minute, flag: invited ? 1 : 0 }));
  }
}
