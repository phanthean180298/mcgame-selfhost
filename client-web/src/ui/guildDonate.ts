/** "Quyên góp bang", the window of the original: silver, gold and materials for the guild. Whether materials are taken is a setting of the server, which says so itself. */
import { donation, donationProblem, materialGift, type Guilds } from "../game/guild.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, showBox } from "./ask.ts";
import { takesDrops } from "./carry.ts";
import { make, wordsOf } from "./dom.ts";
import { line, press, rule, shown, tabsAt, type Spot } from "./exact.ts";
import { slot } from "./frame.ts";
import { see, type Seen } from "./itemView.ts";
import { askNumber } from "./numberBox.ts";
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
  /** A material comes from the bag, and a small box asks how many. */
  private materials(): readonly HTMLElement[] {
    const place = at(make("div"), 133, 173, 34, 34);
    const count = shown([175, 180, 61, 19]);
    const [points, goods] = [line("", [35, 222, 330, 20], { align: "center" }), line("", [35, 241, 330, 20], { align: "center" })];
    let [thing, wanted] = [undefined as Seen | undefined, 0];
    const show = (): void => {
      const gift = thing && materialGift(thing.thing.template, thing.thing.color, wanted);
      const { points: gained, name, count: got } = gift && typeof gift !== "string" ? gift : { points: 0, name: "Vật liệu", count: 0 };
      count.textContent = wanted > 0 ? String(wanted) : "";
      points.textContent = `Bạn sẽ nhận được ${gained} điểm quyên góp`;
      goods.textContent = `Bang hội sẽ nhận được ${name} số lượng ${got}`;
      const element = slot(thing?.item, thing ? clear : undefined);
      if (!thing) { element.disabled = false; element.tabIndex = -1; }
      takesDrops(element, take);
      place.replaceChildren(element);
    };
    const clear = (): void => { [thing, wanted] = [undefined, 0]; show(); };
    const ask = (seen: Seen): void => { if (this.box) askNumber(this.box, seen.item, { buy: (number) => { [thing, wanted] = [seen, Math.min(number, seen.thing.count)]; show(); } }); };
    const take = (sid: number): void => {
      const own = [...this.session.things.values()].find((one) => one.place === sid);
      if (!own) return;
      const problem = materialGift(own.template, own.color, 1);
      if (typeof problem === "string") return showBox(this.ui, "Quyên góp bang", problem);
      see(own).then(ask).catch((error: unknown) => showBox(this.ui, "Quyên góp bang", wordsOf(error)));
    };
    show();
    return [this.help(MATERIAL), place, count, press("Số", [237, 180, 30, 20], "plain", () => { if (thing) ask(thing); }), points, rule(25, 222, 350), goods, rule(25, 240.5, 350),
      press("Quyên góp", [143, 268, 45, 23], "plain", () => {
        const [given, number] = [thing, wanted];
        if (!given || number <= 0) return showBox(this.ui, "Quyên góp bang", "Vui lòng kiểm tra vật liệu và số lượng");
        askBox(this.ui, "Quyên góp bang", "Xác nhận quyên góp?", () => { this.guilds.donateThing(given.thing.id, number); clear(); }, clear, ["OK", "Không"]);
      }), press("Hủy", [213, 268, 45, 23], "plain", () => this.close())];
  }
}
