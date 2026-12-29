/** "Hộp thư" in the places of the original (MailManagerPanel, MailPanel): mails of the system, mails of players, a page for writing, and a window for one mail. */
import "./mailPanel.css";
import { daysLeft, dropQuestion, fromSystem, hasGift, isRead, LONGEST_SUBJECT, LONGEST_TEXT, type Mail, type Mails } from "../game/mail.ts";
import type { Session } from "../game/session.ts";
import { askBox, askPassword, attempt } from "./ask.ts";
import { sample } from "./bench.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { box, line, lines, press, tabsAt } from "./exact.ts";
import { slot } from "./frame.ts";
import { Grid, type GridRow } from "./grid.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const [SIZE, ONE] = [{ width: 280, height: 395 }, { width: 275, height: 395 }];
const ON_PAGE = 12;
const [SYSTEM, WRITE] = [0, 2];
const FAILED = "Chưa làm được, hãy thử lại sau.";
const [CYAN, RED] = ["#1deefb", "#ff0000"];
const FREE_ONLY = "Thư đã chọn không chứa vật phẩm hoặc tiền vàng";

export class MailPanel {
  private box: HTMLElement | undefined;
  private letter: HTMLElement | undefined;
  private opened = 0;
  private tab = SYSTEM!;
  private page = 0;
  private picked: ReadonlySet<number> = new Set();
  private readonly body = make("div");
  private readonly list = new Grid("Thư", [23, 88, 234, 262], [["", 21], ["", 21], ["Người gửi", 52], ["Tiêu đề", 97], ["Còn lại", 43]], () => { const mail = this.mails.get(Number(this.list.chosen)); if (mail) this.showLetter(mail); });
  private readonly receiver = Object.assign(make("input"), { ariaLabel: "Người nhận", maxLength: 30, autocomplete: "off" });
  private readonly subject = Object.assign(make("input"), { ariaLabel: "Tiêu đề", maxLength: LONGEST_SUBJECT, autocomplete: "off" });
  private readonly text = Object.assign(make("textarea"), { ariaLabel: "Nội dung", maxLength: LONGEST_TEXT });
  private readonly turner = pager((step) => { this.page += step; this.draw(); });
  private readonly redraw = (): void => { this.draw(); this.drawLetter(); };

  constructor(private readonly mails: Mails, private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    mails.onSent = () => { for (const field of [this.receiver, this.subject, this.text]) field.value = ""; };
  }
  show(): void { this.open(SYSTEM!); void attempt(this.session, this.tell, this.mails.load(), FAILED); }
  /** Opens the page for writing with a name already in it. */
  write(to: string): void { this.receiver.value = to; this.open(WRITE!); this.subject.focus(); }

  private open(tab: number): void {
    dropWindow(this.box);
    [this.tab, this.page, this.picked] = [tab, 0, new Set()];
    const row = tabRow("Hộp thư", [{ name: "Hệ thống" }, { name: "Người chơi" }, { name: "Viết thư" }], (index) => { [this.tab, this.page, this.picked] = [index, 0, new Set()]; this.draw(); });
    this.box = originalWindow("Hộp thư", SIZE, () => this.close(),
      line("Vui lòng kiểm tra thư hệ thống trong hộp thư hệ thống, cẩn thận tránh bị lừa!", [15, 40, 250, 18], { color: CYAN }), tabsAt(row, 25, 60, [59, 59, 59]), at(this.body, 0, 0));
    this.box.classList.add("mails");
    this.mails.changed.add(this.redraw);
    showWindow(this.ui, this.box);
    (row.children[tab] as HTMLElement).click();
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.closeLetter();
    this.mails.changed.delete(this.redraw);
  }
  private closeLetter(): void { dropWindow(this.letter); this.letter = undefined; this.opened = 0; }

  private draw(): void {
    if (!this.box) return;
    if (this.tab === WRITE) return this.drawWriting();
    const all = this.mails.list(this.tab === SYSTEM);
    const pages = Math.max(1, Math.ceil(all.length / ON_PAGE));
    this.page = Math.min(Math.max(this.page, 0), pages - 1);
    this.turner.show(this.page, pages);
    /** Like the original, "all" leaves out what still holds something. */
    const free = all.filter((mail) => !hasGift(mail)).map(({ id }) => id);
    const isAll = free.length > 0 && free.every((id) => this.picked.has(id));
    const everyone = hint(box("Chọn hết", [20, 353, 47, 22], isAll, () => { this.picked = new Set(isAll ? [] : free); this.draw(); }, undefined, CYAN), FREE_ONLY);
    this.list.fill(all.slice(this.page * ON_PAGE, (this.page + 1) * ON_PAGE).map((mail) => this.row(mail)));
    this.list.element.classList.add("mail-list");
    const drop = make("button", "", "Xóa");
    drop.type = "button";
    drop.addEventListener("click", () => this.askDrop([...this.picked]));
    this.body.replaceChildren(at(make("div", "well"), 15, 80, 250, 300), this.list.element, everyone, tabsAt(make("div", "tabs", drop), 67, 352, [30]), at(this.turner.view, 106, 352, 150));
  }
  private row(mail: Mail): GridRow {
    const isPicked = this.picked.has(mail.id);
    const mark = make("button", "tick");
    Object.assign(mark, { type: "button", ariaPressed: String(isPicked), ariaLabel: `Chọn thư ${mail.subject}` });
    mark.addEventListener("click", (event) => { event.stopPropagation(); this.picked = new Set(isPicked ? [...this.picked].filter((id) => id !== mail.id) : [...this.picked, mail.id]); this.draw(); });
    const letter = make("i", `letter${isRead(mail) ? " read" : ""}${hasGift(mail) ? " gift" : ""}`);
    letter.title = hasGift(mail) ? "Có đính kèm" : "Không đính kèm";
    return { id: String(mail.id), cells: [letter, mark, mail.from, mail.subject, `${daysLeft(mail, this.mails.now)} ngày`] };
  }
  private askDrop(ids: readonly number[], isMany = true): void {
    const all = ids.map((id) => this.mails.get(id)).filter((mail) => mail !== undefined);
    if (all.length === 0) return this.tell("Chưa chọn thư");
    askBox(this.ui, "Hộp thư", dropQuestion(all, isMany), () => this.act(this.mails.drop(all.map(({ id }) => id)).then(() => { this.picked = new Set(); this.draw(); if (all.some(({ id }) => id === this.opened)) this.closeLetter(); })));
  }
  private act(asked: Promise<unknown>): void { void attempt(this.session, this.tell, asked, FAILED); }

  private drawWriting(): void {
    if (this.text.isConnected) return;
    const send = press("Gửi", [204, 345, 48.4, 23], "plain", () => {
      const [to, subject, text] = [this.receiver, this.subject, this.text].map(({ value }) => value.trim()) as [string, string, string];
      if (!to) return this.tell("Điền tên người nhận!");
      askPassword(this.ui, "Gửi thư", `Nhập mật khẩu cấp 2 để gửi thư cho ${to}.`, (word) => this.act(this.mails.send(to, subject, text, word)));
    });
    this.body.replaceChildren(at(make("div", "well"), 15, 80, 250, 300), line("Người nhận", [25, 91, 56, 18]), at(this.receiver, 84, 90, 168, 19), line("Tiêu đề", [25, 116, 56, 18]), at(this.subject, 84, 116, 168, 19),
      at(this.text, 27, 143, 227, 125), lines("Thư của người chơi chỉ gửi được chữ, không kèm tiền hoặc vật phẩm.", [27, 278, 227, 40], "#c9e6ea"), send);
  }

  private showLetter(mail: Mail): void {
    this.closeLetter();
    this.opened = mail.id;
    this.letter = originalWindow("Hộp thư", ONE, () => this.closeLetter());
    this.letter.classList.add("mails", "letter-box");
    showWindow(this.ui, this.letter, this.box);
    this.drawLetter();
    this.act(this.mails.markRead(mail));
  }
  private drawLetter(): void {
    const mail = this.mails.get(this.opened);
    if (!this.letter) return;
    if (!mail) return this.closeLetter();
    const field = (words: string, top: number, className = ""): HTMLElement => { const one = at(make("output", `field ${className}`, words), 56, top, 204, 18); one.title = words; return one; };
    const coins = (left: number, silver: number, gold: number, color?: string): readonly HTMLElement[] => ([[silver, "money", 296], [gold, "gold", 316]] as const).flatMap(([count, kind, top]) =>
      [at(make("i", `cash ${kind}`), left, top, 16, 16), line(number.format(count), [left + 19, top, 50, 18], { size: 10, ...(color ? { color } : {}) })]);
    const place = at(make("div"), 20, 295);
    place.append(slot(undefined));
    if (mail.gift) {
      const { equipment, template, count } = mail.gift;
      see(sample(equipment, template, 0, count)).then((seen) => place.replaceChildren(hint(slot(seen.item, () => undefined), () => explain(seen)))).catch((error: unknown) => console.warn("The gift of a mail could not be shown.", error));
    }
    const take = press("Nhận", [196.8, 297, 50.6, 26], "plain", () => { take.disabled = true; this.act(this.mails.take(mail).then(() => this.tell("Đã nhận đồ trong thư.")).finally(() => { take.disabled = false; })); });
    this.letter.replaceChildren(this.letter.firstElementChild!, line("Từ", [14, 49.5, 42, 18]), field(mail.from, 49.5, fromSystem(mail) ? "system" : ""), line("Tiêu đề", [14, 70.5, 42, 18]), field(mail.subject, 70.5),
      at(make("div", "area", make("p", "scroll mail-text", mail.text)), 15, 98.5, 245, 164.5), line("Đính kèm", [14, 271, 52, 18]), line("Tặng", [70, 272, 60, 18]), line("Thu phí", [140, 272, 60, 18]), place, ...coins(56, mail.silver, mail.gold), ...coins(125.8, mail.feeSilver, mail.feeGold, RED), ...(hasGift(mail) ? [take] : []),
      press("Trả lời", [61.8, 340, 50.6, 26], "plain", () => this.write(mail.from)), press("Xóa", [123.6, 340, 50.6, 26], "plain", () => this.askDrop([mail.id], false)), press("Đóng", [187.2, 340, 50.6, 26], "plain", () => this.closeLetter()));
  }
}
