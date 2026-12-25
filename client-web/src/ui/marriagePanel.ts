/** "Hôn nhân bạn bè" in the places of the original (MarriageManagerPanel, MarriageSeekingPanel): notices of people who look for a partner, proposals and answers. */
import "./marriagePanel.css";
import { Answer, LONGEST_WORDS, MIN_LEVEL, NOTICE_SILVER, ownOf, singlesOf, type Own, type Proposal, type Single } from "../game/marriage.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, askChoice } from "./ask.ts";
import { make } from "./dom.ts";
import { line, press, tabsAt } from "./exact.ts";
import { button } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { table, tabRow } from "./tables.ts";

const NOTICES = 0;
const NOBODY: Own = { notice: "", received: [], news: [] };
const NOTICE_RULES = "Hướng dẫn tìm người yêu:\n1. Gửi thông tin tìm người yêu cần trả 1 triệu bạc.\n2. Gửi lại thông tin tìm người yêu sẽ đè lên thông tin trước đó.";
const PROPOSAL_RULES = "Hướng dẫn cầu hôn:\n1. Trong 1 ngày chỉ có thể cầu hôn 1 người 1 lần.\n2. Trong 1 ngày chỉ có thể cầu hôn tối đa 5 người.";
export interface Meet { whisper(name: string): void; info(id: string): void }

export class MarriagePanel {
  private box: HTMLElement | undefined;
  private writing: HTMLElement | undefined;
  private page = NOTICES;
  private singles: readonly Single[] = [];
  private own = NOBODY;
  private chosen = "";
  private readonly body = make("div");

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly meet: Meet, private readonly tell: (words: string) => void) {
    session.listen("onInitMarriageSekList", (rows) => { this.singles = singlesOf(rows ?? null); this.draw(); });
    session.listen("onInitCharMarriageList", (rows) => { this.own = ownOf(rows ?? null, session.me); this.draw(); });
  }
  toggle(): void {
    if (this.box) return this.close();
    [this.page, this.chosen] = [NOTICES, ""];
    const tabs = tabsAt(tabRow("Hôn nhân bạn bè", [{ name: "Tìm người yêu" }, { name: "Cầu hôn" }], (page) => { [this.page, this.chosen] = [page, ""]; this.draw(); }), 21, 39, [95, 75]);
    this.box = originalWindow("Hôn nhân bạn bè", { width: 600, height: 400 }, () => this.close(), tabs, this.body);
    this.box.classList.add("marriage");
    this.draw();
    showWindow(this.ui, this.box);
    this.session.sendOnly("initMarriage", true);
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.stopWriting();
  }
  private stopWriting(): void { dropWindow(this.writing); this.writing = undefined; }

  private draw(): void {
    if (!this.box) return;
    this.body.replaceChildren(...(this.page === NOTICES ? this.notices() : this.proposals()));
  }
  private notices(): readonly HTMLElement[] {
    const row = (one: Single): HTMLTableRowElement => this.row(one.id, one, [one.name, one.clan, one.sexName, one.level, one.online ? "Online" : "Offline", String(one.liked), ""]);
    const chosen = this.singles.find(({ id }) => id === this.chosen);
    return [
      this.list(["Tên", "Gia tộc", "Giới tính", "Cấp độ", "Trạng thái", "Nhân khí", "Vật phẩm"], this.singles.map(row), "Chưa có ai gửi thông tin tìm người yêu.", 397, 272),
      this.words(`Thông tin tìm người yêu:\n${chosen?.words ?? ""}`, 425, 70, 155, 130),
      this.words(`Thông tin của bạn:\n${this.own.notice}`, 425, 210, 155, 130),
      press("Ta muốn tìm người yêu", [20, 347, 108, 23], "main", () => this.seek()),
      press("Hủy tìm người yêu", [132, 347, 88, 23], "plain", () => this.cancel()),
      press("Ta muốn cầu hôn", [224, 347, 84, 23], "main", () => this.propose(chosen)),
      line("*Nhấn đôi để mở menu, xem và chat với người chơi đang online", [314, 350, 268, 18], { size: 10, color: "#ffdf71" }),
    ];
  }
  private proposals(): readonly HTMLElement[] {
    const { received, news } = this.own;
    const row = (one: Proposal): HTMLTableRowElement => this.row(String(one.request), one, [one.name, one.clan, one.sexName, one.level, one.online ? "Online" : "Offline", this.answers(one)]);
    const chosen = received.find(({ request }) => String(request) === this.chosen);
    return [
      this.list(["Tên", "Gia tộc", "Giới tính", "Cấp độ", "Trạng thái", "Phản hồi"], received.map(row), "Chưa có ai cầu hôn bạn.", 390, 300),
      this.words(`Thông tin cầu hôn:\n${chosen?.words ?? ""}`, 418, 70, 162, 145),
      this.words(`Động thái cầu hôn cá nhân:\n${news.join("\n")}`, 418, 225, 162, 145),
    ];
  }
  private list(names: readonly string[], rows: readonly HTMLTableRowElement[], empty: string, width: number, height: number): HTMLElement {
    return at(make("div", "well scroll", rows.length > 0 ? table(names, rows) : make("p", "soft empty", empty)), 20, 70, width, height);
  }
  private words(words: string, left: number, top: number, width: number, height: number): HTMLElement { return at(make("p", "well words", words), left, top, width, height); }
  private row(key: string, about: Single, cells: readonly (string | HTMLElement)[]): HTMLTableRowElement {
    const name = Object.assign(make("button", "leaf", about.name), { type: "button", ariaPressed: String(key === this.chosen) });
    const row = make("tr", about.online ? "" : "off", ...cells.map((cell, index) => make("td", "", index === 0 ? name : cell)));
    if (key === this.chosen) row.setAttribute("aria-current", "true");
    row.addEventListener("click", ({ detail }) => {
      if (detail > 1) return askChoice(this.ui, about.name, "Bạn muốn làm gì?", [["Chat mật", () => this.meet.whisper(about.name)], ["Thông tin", () => this.meet.info(about.id)]]);
      this.chosen = key;
      this.draw();
    });
    return row;
  }
  private answers(one: Proposal): HTMLElement {
    if (one.answer !== Answer.none) return make("span", "", one.answer === Answer.yes ? "Đã tiếp nhận" : "Đã từ chối");
    const answer = (words: string, title: string, kind: "main" | "plain", value: number, question: string): HTMLElement => {
      const element = Object.assign(button(words, kind, () => askBox(this.ui, title, question, words, () => this.session.sendOnly("marriageReqFeedback", one.request, value))), { ariaLabel: title });
      element.addEventListener("click", (event) => event.stopPropagation());
      return element;
    };
    return make("div", "answers",
      answer("Đồng ý", "Tiếp nhận cầu hôn", "main", Answer.yes, `Bạn đồng ý kết hôn với ${one.name}? Sau đó hai bạn là vợ chồng.`),
      answer("Từ chối", "Từ chối cầu hôn", "plain", Answer.no, `Bạn từ chối lời cầu hôn của ${one.name}?`));
  }
  private cancel(): void {
    if (this.own.notice) askBox(this.ui, "Hủy tìm người yêu", "Xóa thông tin tìm người yêu của bạn? Bạc đã trả không được hoàn lại.", "Xóa", () => this.session.sendOnly("cancelMarriageSekInfo"));
    else this.tell("Bạn chưa gửi thông tin tìm người yêu.");
  }
  private seek(): void {
    const { self } = this.session;
    if (numberOf(self, "level") < MIN_LEVEL) return this.tell("Người chơi cấp độ từ 30 trở lên mới có thể gửi thông tin tìm người yêu");
    if (numberOf(self, "money") + numberOf(self, "moneyBind") < NOTICE_SILVER) return this.tell("Tìm người yêu cần trả 1 triệu bạc");
    this.write("Vui lòng điền thông tin tìm người yêu:", NOTICE_RULES, "Tìm người yêu cần trả 1 triệu bạc, xác nhận tìm người yêu?", (words) => this.session.sendOnly("marriageSeeking", words, 0));
  }
  private propose(to: Single | undefined): void {
    const { self } = this.session;
    if (numberOf(self, "level") < MIN_LEVEL) return this.tell("Người chơi cấp độ từ 30 trở lên mới có thể cầu hôn");
    if (!to) return this.tell("Trước tiên cần chọn đối tượng cầu hôn");
    if (to.sex === numberOf(self, "gender")) return this.tell("Không thể cầu hôn người cùng giới");
    this.write("Vui lòng điền thông tin cầu hôn:", PROPOSAL_RULES, `Xác nhận cầu hôn [${to.name}]?`, (words) => this.session.sendOnly("marriageRequest", Number(to.id), to.name, words));
  }
  private write(label: string, rules: string, question: string, send: (words: string) => void): void {
    this.stopWriting();
    const text = Object.assign(make("textarea"), { ariaLabel: label, maxLength: LONGEST_WORDS });
    const done = (): void => {
      const words = text.value.trim();
      if (!words) return this.tell("Hãy điền lời nhắn trước khi gửi.");
      askBox(this.ui, "Hôn nhân", question, "Đồng ý", () => { this.stopWriting(); send(words); });
    };
    this.writing = originalWindow("Gửi", { width: 220, height: 285 }, () => this.stopWriting(), at(make("p", "well words rules", rules), 10, 39, 200, 82), line(label, [10, 125, 200, 18]), at(text, 10, 148, 200, 100),
      press("OK", [50, 254, 55, 21], "main", done), press("Hủy", [115, 254, 55, 21], "plain", () => this.stopWriting()));
    this.writing.classList.add("marriage");
    showWindow(this.ui, this.writing);
    text.focus();
  }
}
