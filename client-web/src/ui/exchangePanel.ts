/** "Đổi vàng" (ExchangePanel): coin into gold. Gifts for exchanged coin and the own history stand in the place of the rows that are gone. */
import "./exchangePanel.css";
import { NOT_OPEN, REASONS, type Donates, type DonateItem, type Milestone } from "../game/donate.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, stepper } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const FAILED = "Chưa làm được, hãy thử lại sau.";
const PAGES = ["Hướng dẫn", "Quà mốc", "Lịch sử"] as const;
const time = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

export const sampleOf = ({ equipment, template, count, bound }: DonateItem): Parameters<typeof see>[0] => ({ id: 0, equipment, template, place: 0, count, color: 0, stars: 0, prefix: 0, bound, bonuses: [] });

export class ExchangePanel {
  private box: HTMLElement | undefined;
  private readonly page = make("div", "well thin scroll exchange-page");
  private readonly body = make("div");
  private shown: (typeof PAGES)[number] = "Hướng dẫn";
  private wanted = 0;
  private turn = 0;
  constructor(private readonly session: Session, private readonly donates: Donates, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    donates.changed.add(() => { if (this.box) this.draw(); });
  }
  toggle(): void {
    if (this.box) return this.close();
    this.act(this.donates.load().then(({ enabled }) => { if (enabled) this.open(); else this.tell(NOT_OPEN); }));
  }
  private open(): void {
    if (this.box) return;
    [this.shown, this.wanted] = ["Hướng dẫn", 0];
    this.box = originalWindow("Đổi vàng", { width: 300, height: 310 }, () => this.close(), at(this.page, 15, 40, 270, 110), this.body);
    this.box.classList.add("exchange");
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void { this.turn += 1; dropWindow(this.box); this.box = undefined; }
  private act(asked: Promise<unknown>): void { void attempt(this.session, this.tell, asked, FAILED); }
  private deed(asked: Promise<string>): void { this.act(asked.then((words) => { if (words) this.tell(words); })); }
  private draw(): void {
    const { coin, goldPerCoin } = this.donates.state;
    this.wanted = Math.min(this.wanted, coin);
    const gold = at(make("output", "field"), 113, 231, 102, 18);
    const count = (): void => { gold.textContent = number.format(this.wanted * goldPerCoin); };
    count();
    const field = stepper([113, 195, 102, 22], "Số coin muốn đổi", this.wanted, coin, (value) => { this.wanted = value; count(); });
    this.body.replaceChildren(
      line("Coin", [16, 163, 90, 18]), at(make("output", "field", number.format(coin)), 113, 163, 102, 18), line("Đổi coin", [16, 197, 90, 18]), field, line("Vàng nhận được", [16, 231, 96, 18]), gold,
      press("Đổi", [234, 194, 50, 23], "main", () => this.exchange()),
      ...PAGES.map((name, index) => { const head = press(name, [18 + index * 90, 266, 84, 23], name === this.shown ? "main" : "plain", () => { this.shown = name; this.draw(); }); head.ariaPressed = String(name === this.shown); return head; }));
    this.turn += 1;
    if (this.shown === "Hướng dẫn") this.page.replaceChildren(...[`1 coin đổi được ${number.format(goldPerCoin)} vàng.`, "Coin dùng chung cho mọi nhân vật của tài khoản, vàng vào nhân vật đang chơi.", "Đổi đủ mốc coin thì nhận được quà, quà gửi qua thư."].map((words) => make("p", "", words)));
    else if (this.shown === "Quà mốc") this.drawGifts(); else this.drawHistory();
  }
  private exchange(): void {
    const { wanted } = this;
    if (wanted < 1) return this.tell(this.donates.state.coin > 0 ? "Hãy nhập số coin muốn đổi." : "Tài khoản chưa có coin.");
    askBox(this.ui, "Đổi vàng", `Xác nhận dùng ${number.format(wanted)} coin để đổi ${number.format(wanted * this.donates.state.goldPerCoin)} vàng?`, "Đổi", () => this.deed(this.donates.exchange(wanted)));
  }
  private drawGifts(): void {
    const { milestones, exchanged } = this.donates.state;
    this.page.replaceChildren(make("p", "soft", `Đã đổi: ${number.format(exchanged)} coin`), ...milestones.map((one) => this.gift(one, exchanged)), ...(milestones.length === 0 ? [make("p", "", "Chưa có mốc quà nào.")] : []));
  }
  private gift({ id, coin, name, money, gold, items, claimed }: Milestone, exchanged: number): HTMLElement {
    const take = Object.assign(make("button", "btn plain", claimed ? "Đã nhận" : "Nhận"), { type: "button", disabled: claimed || exchanged < coin } as const);
    take.addEventListener("click", () => { take.disabled = true; this.deed(this.donates.take(id).finally(() => { if (this.box) this.draw(); })); });
    const coins = [...(money > 0 ? [`${number.format(money)} bạc`] : []), ...(gold > 0 ? [`${number.format(gold)} vàng`] : [])].join(", ");
    const things = items.map((item) => {
      const place = make("span", "exchange-item");
      see(sampleOf(item)).then((seen) => place.replaceChildren(hint(slot(seen.item), () => explain(seen)))).catch((error: unknown) => console.warn("A gift could not be shown.", error));
      return place;
    });
    return make("div", "exchange-gift", make("p", "", make("b", "", name || `Mốc ${number.format(coin)}`), ` ${number.format(coin)} coin`, ...(coins ? [make("br"), coins] : [])), make("div", "", ...things), take);
  }
  private drawHistory(): void {
    const { turn } = this;
    this.page.replaceChildren(make("p", "soft", "Đang tải…"));
    this.act(this.donates.history().then((all) => {
      if (turn !== this.turn) return;
      this.page.replaceChildren(...all.map(({ asset, amount, reason, date }) => make("p", "exchange-line", make("span", "", time.format(date)), make("span", "", REASONS[reason] ?? reason), make("b", "", `${amount > 0 ? "+" : ""}${number.format(amount)} ${asset}`))), ...(all.length === 0 ? [make("p", "", "Chưa có giao dịch nào.")] : []));
    }));
  }
}
