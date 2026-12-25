/** The wedding hall in the places of the original (WeddingBookPanel): who booked when, the own booking, and the vows. The elder's menu opens it. */
import "./marriagePanel.css";
import { channels, type Channel } from "../game/channels.ts";
import { hallsOf, newsOf, soonest, timeOf, vow, type Hall } from "../game/marriage.ts";
import type { Session } from "../game/session.ts";
import { askBox, choiceInput } from "./ask.ts";
import { make } from "./dom.ts";
import { box, line, press, stepper } from "./exact.ts";
import { button } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { table } from "./tables.ts";

const NAME = "Đặt trước lễ đường";
const [LAST_HOUR, LAST_MINUTE] = [23, 59];
const INVITED_RULE = "Đánh dấu: Chỉ có người chơi có thiệp mời của bạn mới có thể vào lễ đường.\nKhông chọn: Tất cả người chơi đều có thể vào lễ đường.";

export class WeddingPanel {
  private box: HTMLElement | undefined;
  private halls: readonly Hall[] = [];
  private lines: readonly Channel[] = [];
  private form = { line: 0, hour: 0, minute: 0, invited: false };
  private readonly body = make("div");

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly hear: (words: string) => void) {
    session.listen("onInitBookList", (rows) => { this.halls = hallsOf(rows ?? null, session.me); void this.show(); });
    session.listen("onSysEvent", (value) => { const words = newsOf(value ?? null); if (words) this.hear(words); });
    session.listen("onChangeRingMale", (name) => this.ask(String(name), true));
    session.listen("onChangeRingFemale", (name) => this.ask(String(name), false));
  }
  private ask(other: string, isGroom: boolean): void {
    askBox(this.ui, "Hôn lễ", vow(String(this.session.self.name ?? ""), other, isGroom), "Con đồng ý", () => this.session.sendOnly("changeRing"));
  }
  private async show(): Promise<void> {
    if (this.lines.length === 0) this.lines = await channels(this.session).catch(() => []);
    if (!this.box) {
      const first = soonest(Date.now());
      this.form = { line: this.session.channel - 1, hour: first.getHours(), minute: first.getMinutes(), invited: false };
      this.box = originalWindow(NAME, { width: 400, height: 370 }, () => this.close(), this.body);
      this.box.classList.add("marriage", "wedding");
      showWindow(this.ui, this.box);
    }
    this.draw();
  }
  private close(): void { dropWindow(this.box); this.box = undefined; }
  private nameOf(line: number): string { return this.lines.find(({ id }) => id === line)?.name.replace(/ \(.*$/, "") ?? `Kênh ${line + 1}`; }
  private draw(): void {
    const own = this.halls.find(({ isOwn }) => isOwn);
    const rows = this.halls.map((hall) => make("tr", "", make("td", "", this.nameOf(hall.line)), make("td", "", hall.couple), make("td", "", timeOf(hall.at)),
      make("td", "", make("div", "answers", button("Vào lễ đường", "main", () => this.session.sendOnly("enterWeddingHall", Number(hall.host)))))));
    const list = at(make("div", "well scroll", rows.length > 0 ? table(["Kênh", "Người đặt trước", "Thời gian đặt trước", ""], rows) : make("p", "soft empty", "Chưa có ai đặt lễ đường.")), 10, 40, 380, 245);
    this.body.replaceChildren(list, at(make("div", "well thin"), 10, 290, 380, 62), ...(own ? this.booked(own) : this.booking()));
  }
  private booked({ line: channel, at: when, invited }: Hall): readonly HTMLElement[] {
    return [
      line(`Bạn đã đặt: ${this.nameOf(channel)}, ${timeOf(when)}`, [20, 297, 280, 20]),
      line(invited ? "Khách cần có thiệp mời" : "Mọi người chơi đều có thể vào", [20, 320, 280, 20], { color: "#ffdf71" }),
      press("Hủy đặt trước", [305, 317, 78, 23], "plain", () => askBox(this.ui, NAME, "Bạn xác nhận hủy?", "Hủy đặt trước", () => this.session.sendOnly("cancelWeddingHall"))),
    ];
  }
  private booking(): readonly HTMLElement[] {
    const { form } = this;
    const choice = choiceInput("Kênh", this.lines.filter(({ fullness }) => fullness !== "closed" && fullness !== "auction" && fullness !== "guild").map(({ id }) => [String(id), this.nameOf(id)] as const));
    choice.value = String(form.line);
    if (choice.selectedIndex < 0 && choice.options.length > 0) { choice.selectedIndex = 0; form.line = Number(choice.value); }
    choice.addEventListener("change", () => { form.line = Number(choice.value); });
    return [
      line("Đặt trước", [150, 294, 100, 20], { align: "center", color: "#ffdf71" }),
      hint(box("Dùng thiệp mời", [275, 294, 110, 20], form.invited, () => { form.invited = !form.invited; this.draw(); }), INVITED_RULE),
      line("Kênh", [18, 320, 34, 20]), at(choice, 52, 317, 88, 24),
      stepper([148, 318, 52, 22], "Giờ", form.hour, LAST_HOUR, (hour) => { form.hour = hour; }), line("giờ", [203, 320, 24, 20]),
      stepper([228, 318, 52, 22], "Phút", form.minute, LAST_MINUTE, (minute) => { form.minute = minute; }), line("phút", [283, 320, 28, 20]),
      press("Đặt trước", [315, 317, 68, 23], "main", () => this.book()),
    ];
  }
  private book(): void {
    const { line: channel, hour, minute, invited } = this.form;
    askBox(this.ui, NAME, `Thông báo: ${this.nameOf(channel)}, ${hour} giờ ${minute} phút sẽ mở, số bạc cần cho lễ đường là 299 vạn cho Lễ Cưới Thông Thường, 399 vạn cho Lễ Cưới Cao Cấp, 500 vạn cho Lễ Cưới Quý Giá, xin vui lòng xác nhận!`, "Đồng ý",
      () => this.session.sendOnly("bookWeddingHall", { line: channel, hour, minute, flag: invited ? 1 : 0 }));
  }
}
