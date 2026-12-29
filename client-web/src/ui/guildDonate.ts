/** "Quyên góp bang", the window of the original: silver and gold for the guild. The page for materials stands there too, but the server takes none. */
import { donation, donationProblem, type Guilds } from "../game/guild.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, showBox } from "./ask.ts";
import { make } from "./dom.ts";
import { line, press, tabsAt, type Spot } from "./exact.ts";
import { slot } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const MONEY = `Hướng dẫn quyên góp tiền vàng: 
     Bạn có thể điền số lượng vào ô dưới đây để quyên góp. Khi quyên góp tiền sẽ nhận được điểm cống hiến bang hội, số tiền quyên góp sẽ được tích trữ để làm phí xây dựng phát triển bang hội (số tiền quyên góp là bội số của 1000).`;
const MATERIAL = `Hướng dẫn quyên góp nguyên liệu: 
     Bạn có thể điền số lượng vào ô dưới đây để tiến hành quyên góp. Khi quyên góp sẽ nhận được điểm cống hiến bang hội, số nguyên liệu quyên góp sẽ được tích trữ để xây dựng phát triển bang hội (có thể quyên góp nguyên liệu cấp 3 trở lên và các nguyên liệu đặc biệt).`;

export class GuildDonate {
  private box: HTMLElement | undefined;
  private readonly body = make("div", "guild-page");
  constructor(private readonly guilds: Guilds, private readonly session: Session, private readonly ui: HTMLElement) {}

  open(): void {
    this.close();
    const heads = tabsAt(tabRow("Quyên góp bang", [{ name: "Tiền" }, { name: "Vật liệu" }], (index) => this.body.replaceChildren(...(index === 0 ? this.money() : this.materials()))), 25, 40, [50, 50]);
    this.box = originalWindow("Quyên góp bang", { width: 400, height: 321.4 }, () => this.close(), at(make("div", "area"), 15, 60, 370, 246), heads, this.body);
    this.box.classList.add("guild-donate");
    this.body.replaceChildren(...this.money());
    showWindow(this.ui, this.box);
  }
  private close(): void { dropWindow(this.box); this.box = undefined; }
  private help(words: string): HTMLElement { return at(make("div", "well guild-rules", make("p", "scroll", words)), 25, 70, 350, 78); }
  private money(): readonly HTMLElement[] {
    const field = (name: string, [left, top, width, height]: Spot): HTMLInputElement => {
      const input = at(Object.assign(make("input"), { type: "text", inputMode: "numeric", ariaLabel: name }), left, top, width, height);
      input.addEventListener("input", () => { input.value = input.value.replace(/\D/g, ""); show(); });
      return input;
    };
    const [silver, gold] = [field("Bạc", [100, 172, 85, 19]), field("Vàng", [243, 172, 85, 19])];
    const [points, money] = [line("", [54, 209, 300, 20]), line("", [54, 235, 300, 20])];
    const read = (): readonly [silver: number, gold: number] => [Number(silver.value), Number(gold.value)];
    const show = (): void => {
      const gift = donation(...read());
      points.textContent = `Bạn sẽ nhận được ${gift.points} điểm quyên góp`;
      money.textContent = `Bang hội sẽ nhận được ${gift.money} điểm tiền bang hội`;
    };
    const clear = (): void => { silver.value = ""; gold.value = ""; show(); };
    show();
    return [this.help(MONEY), line("Bạc", [54, 172, 45, 20]), silver, line("Vàng", [195, 172, 45, 20]), gold, points, money,
      press("Quyên góp", [143, 268, 45, 23], "plain", () => this.give(...read(), clear)), press("Hủy", [213, 268, 45, 23], "plain", () => this.close())];
  }
  private give(silver: number, gold: number, clear: () => void): void {
    if (silver <= 0 && gold <= 0) return;
    const { self } = this.session;
    const problem = donationProblem(silver, gold, { silver: numberOf(self, "money"), gold: numberOf(self, "gold") });
    if (problem) return showBox(this.ui, "Quyên góp bang", problem);
    askBox(this.ui, "Quyên góp bang", "Xác nhận quyên góp?", () => { this.guilds.donate(silver, gold); clear(); }, clear, ["OK", "Không"]);
  }
  private materials(): readonly HTMLElement[] {
    const give = press("Quyên góp", [143, 268, 45, 23], "plain", () => undefined);
    const count = at(Object.assign(make("input"), { type: "text", disabled: true, ariaLabel: "Số lượng" }), 175, 180, 61, 19);
    give.disabled = true;
    return [this.help(MATERIAL), at(slot(undefined), 133, 173, 34, 34), count, line("Số", [237, 180, 40, 20]),
      line("Bạn sẽ nhận được 0 điểm quyên góp", [35, 222, 330, 20], { align: "center" }), line("Bang hội sẽ nhận được Vật liệu số lượng 0", [35, 241, 330, 20], { align: "center" }),
      give, press("Hủy", [213, 268, 45, 23], "plain", () => this.close())];
  }
}
