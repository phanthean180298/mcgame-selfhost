/** "Hôn nhân bạn bè" in the places of the original (MarriageManagerPanel, MarriageSeekingPanel): notices of people who look for a partner, proposals and answers. */
import "./marriagePanel.css";
import { Answer, LONGEST_WORDS, MIN_LEVEL, NOTICE_SILVER, ownOf, singlesOf, type Own, type Proposal, type Single } from "../game/marriage.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, showBox } from "./ask.ts";
import { make } from "./dom.ts";
import { line, press, tabsAt, told } from "./exact.ts";
import { Grid } from "./grid.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { personLines, type Meeting } from "./personLines.ts";
import { USES, useButton } from "./personUses.ts";
import { popMenu } from "./popMenu.ts";
import { tabRow } from "./tables.ts";

const NOTICES = 0;
const NOBODY: Own = { notice: "", received: [], news: [] };
const NOTICE_RULES = "Hướng dẫn tìm người yêu:\n1. Gửi thông tin tìm người yêu cần trả 1 triệu bạc.\n2. Gửi lại thông tin tìm người yêu sẽ đè lên thông tin trước đó.";
const PROPOSAL_RULES = "Hướng dẫn cầu hôn:\n1. Trong 1 ngày chỉ có thể cầu hôn 1 người 1 lần.\n2. Trong 1 ngày chỉ có thể cầu hôn tối đa 5 người.";
const cellsOf = ({ name, clan, sexName, level, online }: Single): readonly string[] => [name, clan, sexName, level, online ? "Online" : "Offline"];

export class MarriagePanel {
  private box: HTMLElement | undefined;
  private writing: HTMLElement | undefined;
  private page = NOTICES;
  private singles: readonly Single[] = [];
  private own = NOBODY;
  private readonly body = make("div");
  private readonly notices = new Grid("Tìm người yêu", [30, 80, 377, 252], [["Tên", 80], ["Gia tộc", 60], ["Giới tính", 46.8], ["Cấp độ", 46.8], ["Trạng thái", 50], ["Nhân khí", 46.8], ["Vật phẩm", 46.6]], () => this.draw());
  private readonly proposals = new Grid("Cầu hôn", [30, 80, 370, 280], [["Tên", 80], ["Gia tộc", 60], ["Giới tính", 55], ["Cấp độ", 50], ["Trạng thái", 55], ["Phản hồi", 70]], () => this.draw());

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly meeting: Meeting, private readonly tell: (words: string) => void) {
    session.listen("onInitMarriageSekList", (rows) => { this.singles = singlesOf(rows ?? null); this.fill(); });
    session.listen("onInitCharMarriageList", (rows) => { this.own = ownOf(rows ?? null, session.me); this.fill(); });
  }
  toggle(): void {
    if (this.box) return this.close();
    this.page = NOTICES;
    const tabs = tabsAt(tabRow("Hôn nhân bạn bè", [{ name: "Tìm người yêu" }, { name: "Cầu hôn" }], (page) => { this.page = page; this.draw(); }), 21, 39, [95, 75]);
    this.box = originalWindow("Hôn nhân bạn bè", { width: 600, height: 400 }, () => this.close(), tabs, at(make("div", "well"), 10, 60, 580, 320), this.body);
    this.box.classList.add("marriage");
    this.fill();
    showWindow(this.ui, this.box);
    this.session.sendOnly("initMarriage", true);
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.stopWriting();
  }
  private stopWriting(): void { dropWindow(this.writing); this.writing = undefined; }

  private fill(): void {
    if (!this.box) return;
    this.notices.fill(this.singles.map((one) => ({ id: one.id, cells: [...cellsOf(one), String(one.liked), this.gifts(one.name)], open: (x, y) => popMenu(this.ui, x, y, personLines(this.meeting, one.id, one.name)) })));
    this.proposals.fill(this.own.received.map((one) => ({ id: String(one.request), cells: [...cellsOf(one), this.answers(one)] })));
    this.draw();
  }
  private gifts(name: string): HTMLElement {
    const { session, ui, tell } = this;
    return make("div", "marriage-uses", useButton(session, ui, { ...USES.flower, name: "Tặng hoa", none: "Bạn không có hoa có thể tặng.", count: "Chọn số hoa cần tặng: " }, name, tell), useButton(session, ui, { ...USES.egg, name: "Ném trứng", none: "Bạn không có trứng có thể dùng." }, name, tell));
  }
  /** As in the original, a press on a heart answers at once. */
  private answers({ request, answer }: Proposal): HTMLElement | string {
    if (answer !== Answer.none) return answer === Answer.yes ? "Đã tiếp nhận" : "Đã từ chối";
    const heart = (picture: string, name: string, value: number): HTMLElement => {
      const one = hint(Object.assign(make("button", `person-use ${picture}`), { type: "button", ariaLabel: name }), name);
      one.addEventListener("click", (event) => { event.stopPropagation(); this.session.sendOnly("marriageReqFeedback", request, value); });
      return one;
    };
    return make("div", "marriage-uses hearts", heart("personaccept", "Tiếp nhận cầu hôn", Answer.yes), heart("personrefuse", "Từ chối cầu hôn", Answer.no));
  }
  private draw(): void {
    if (!this.box) return;
    this.body.replaceChildren(...(this.page === NOTICES ? this.noticePage() : this.proposalPage()));
  }
  private noticePage(): readonly HTMLElement[] {
    const chosen = this.singles.find(({ id }) => id === this.notices.chosen);
    return [
      at(make("div", "well"), 20, 70, 397, 272), this.notices.element,
      told(chosen ? `Thông tin tìm người yêu:\n${chosen.words}` : "", [425, 70, 155, 130]), told(`Thông tin tìm người yêu:\n${this.own.notice}`, [425, 210, 155, 130]),
      press("Ta muốn tìm người yêu", [20, 347, 108, 23], "plain", () => this.seek()),
      press("Hủy tìm người yêu", [132, 347, 88, 23], "plain", () => this.session.sendOnly("cancelMarriageSekInfo")),
      press("Ta muốn cầu hôn", [224, 347, 84, 23], "plain", () => this.propose(chosen)),
      line("*Nhấn đôi để mở menu, xem và chat với người chơi đang online", [312, 350, 268, 20]),
    ];
  }
  private proposalPage(): readonly HTMLElement[] {
    const chosen = this.own.received.find(({ request }) => String(request) === this.proposals.chosen);
    return [
      at(make("div", "well"), 20, 70, 390, 300), this.proposals.element,
      told(chosen ? `Thông tin cầu hôn:\n${chosen.words}` : "", [418, 70, 162, 145]), told(`Động thái cầu hôn cá nhân:\n${this.own.news.join("\n")}`, [418, 225, 162, 145]),
    ];
  }
  private seek(): void {
    const { self } = this.session;
    if (numberOf(self, "level") < MIN_LEVEL) return showBox(this.ui, "", "Người chơi cấp độ từ 30 trở lên mới có thể gửi thông tin tìm người yêu");
    if (numberOf(self, "money") + numberOf(self, "moneyBind") <= NOTICE_SILVER) return showBox(this.ui, "", "Tìm người yêu cần trả 1 triệu bạc");
    this.write("Vui lòng điền thông tin tìm người yêu:", NOTICE_RULES, "Tìm người yêu cần trả 1 triệu bạc, xác nhận tìm người yêu?", (words) => this.session.sendOnly("marriageSeeking", words, 0));
  }
  private propose(to: Single | undefined): void {
    const { self } = this.session;
    if (numberOf(self, "level") < MIN_LEVEL) return showBox(this.ui, "", "Người chơi cấp độ từ 30 trở lên mới có thể cầu hôn");
    if (!to) return showBox(this.ui, "", "Trước tiên cần chọn đối tượng cầu hôn");
    if (to.sex === numberOf(self, "gender")) return showBox(this.ui, "", "Không thể cầu hôn người cùng giới");
    this.write("Vui lòng điền thông tin cầu hôn:", PROPOSAL_RULES, `Xác nhận cầu hôn [${to.name}]?`, (words) => this.session.sendOnly("marriageRequest", Number(to.id), to.name, words));
  }
  /** The window goes away with either answer to its question. */
  private write(label: string, rules: string, question: string, send: (words: string) => void): void {
    this.stopWriting();
    const text = Object.assign(make("textarea", "outline"), { ariaLabel: label, maxLength: LONGEST_WORDS });
    const done = (): void => askBox(this.ui, "", question, () => { this.stopWriting(); send(text.value.trim()); }, () => this.stopWriting());
    this.writing = originalWindow("Gửi", { width: 220, height: 285 }, () => this.stopWriting(), at(make("p", "outline scroll words", rules), 10, 39, 200, 75), line(label, [10, 120, 200, 20]), at(text, 10, 148, 200, 100),
      press("OK", [60, 256, 40, 19], "pay", done), press("Hủy", [120, 256, 40, 19], "pay", () => this.stopWriting()));
    this.writing.classList.add("marriage");
    showWindow(this.ui, this.writing);
    text.focus();
  }
}
