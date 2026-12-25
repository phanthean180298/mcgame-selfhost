/** The window "Ủy thác offline" of the original: experience for the time away, for the character and for the pet that fights. */
import "./offlinePanel.css";
import { numberOf } from "../game/hero.ts";
import { clockOf, dealOf, expPerHour, hoursOf, LEAST_LEVEL, MOST_HOURS, takeRest, WAYS, type Rester } from "../game/offline.ts";
import { idOf, isFighting, type Pet } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { button } from "./frame.ts";
import { dropWindow, originalWindow, showWindow, tick } from "./original.ts";
import { isUpright, tabRow } from "./tables.ts";

const HELP: Readonly<Record<Rester, readonly string[]>> = {
  hero: [
    "Người chơi cấp 30 trở lên có thể dùng chức năng ủy thác ở bất kỳ dạng nào.",
    "Khi bạn offline thì sẽ tự động chuyển sang trạng thái ủy thác, lượng kinh nghiệm nhận được phụ thuộc vào thời gian offline (thời gian offline của nhân vật và pet là giống nhau).",
    "Khi bạn sử dụng ủy thác dạng thường thì sẽ không phải trả bạc hay vàng, tuy nhiên kinh nghiệm nhận được rất ít.",
    "Khi bạn sử dụng ủy thác bạc thì sẽ phải trả một lượng bạc, tuy nhiên kinh nghiệm nhận được sẽ nhiều hơn.",
    "Khi sử dụng ủy thác bạc, người chơi có thể chọn trả bằng bạc hoặc ngân phiếu, khi chọn ủy thác vàng cũng có thể chọn trả vàng hoặc kim phiếu.",
    "Khi bạn chọn ủy thác 10 vàng, mỗi giờ sẽ phải trả 10 vàng, tuy nhiên kinh nghiệm nhận được sẽ gấp đôi so với ủy thác bạc.",
    "Khi bạn chọn ủy thác 20 vàng, mỗi giờ sẽ phải trả 20 vàng, tuy nhiên kinh nghiệm nhận được sẽ gấp 3 so với ủy thác bạc.",
    "Nếu bạn không nhận kinh nghiệm thì số kinh nghiệm đó sẽ tự động tích lũy dần.",
  ],
  pet: [
    "Pet đang chiến đấu cho người chơi cấp 30 trở lên có thể dùng chức năng ủy thác pet để nhận kinh nghiệm.",
    "Nếu bạn không nhận kinh nghiệm, số kinh nghiệm này sẽ tự động tích lũy theo thời gian offline (nhân vật và pet có thời gian offline như nhau).",
    "Pet chỉ có trả vàng mới có thể nhận kinh nghiệm ủy thác, có thể chia thành đợt để nhận.",
    "Khi bạn chọn ủy thác 10 vàng, cứ mỗi giờ sẽ phải trả 10 vàng, lượng kinh nghiệm pet nhận được sẽ tăng gấp đôi.",
    "Khi bạn chọn ủy thác 20 vàng, cứ mỗi giờ sẽ phải trả 20 vàng, lượng kinh nghiệm pet nhận được sẽ tăng gấp 3.",
    "Khi bạn chọn ủy thác 40 vàng, cứ mỗi giờ sẽ phải trả 40 vàng, lượng kinh nghiệm pet nhận được sẽ tăng gấp 5.",
    "Khi pet nhận kinh nghiệm, cấp độ của pet không được vượt quá nhân vật 5 cấp.",
  ],
};
const row = (name: string, ...inside: readonly (Node | string)[]): HTMLElement => make("div", "rest-row", make("span", "", name), ...inside);
const field = (words: string): HTMLElement => make("output", "field", words);

export class OfflinePanel {
  private box: HTMLElement | undefined;
  private who: Rester = "hero";
  private chosen = 0;
  private hours = 0;
  private isPart = false;
  private isBusy = false;
  private readonly page = make("div", "well");
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    const noPet = (): void => this.tell("Chỉ pet đang chiến đấu và đã khóa mới ủy thác được.");
    const tabs = tabRow("Ủy thác", [{ name: "Ủy thác nhân vật" }, { name: "Ủy thác pet hiện tại", ...(this.pet ? {} : { shut: noPet }) }], (index) => this.show(index === 0 ? "hero" : "pet"));
    this.box = originalWindow("Ủy thác offline", isUpright() ? { width: 330, height: 560 } : { width: 540, height: 430 }, () => this.close(), tabs, this.page);
    this.box.classList.add("rest");
    this.show("hero");
    showWindow(this.ui, this.box);
    this.session.selfChanged.add(this.draw);
  }
  private close(): void {
    this.session.selfChanged.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private show(who: Rester): void {
    [this.who, this.chosen, this.hours, this.isPart] = [who, 0, 0, who === "pet"];
    this.draw();
  }
  /** The original shows the page of the pet only for a bound one that fights. */
  private get pet(): Pet | undefined {
    const pet = [...this.session.pets.values()].find((one) => idOf(one) === this.session.pet) ?? [...this.session.pets.values()].find(isFighting);
    return pet && numberOf(pet, "binded") > 0 ? pet : undefined;
  }
  /** The pet is always paid by whole hours, the character only when one takes a part. */
  private get time(): number {
    const all = hoursOf(this.session.offline);
    return this.isPart ? Math.min(this.hours, all) : all;
  }
  private readonly draw = (): void => {
    const { session, who, page } = this;
    const own = numberOf(session.self, "level");
    const level = who === "hero" ? own : numberOf(this.pet ?? {}, "level");
    const ways = WAYS[who];
    const list = make("div", "rest-ways", make("h3", "", "Exp nhận mỗi giờ"), ...ways.map((way, index) => {
      const press = tick(way.name, index === this.chosen, () => { this.chosen = index; this.draw(); });
      press.role = "radio";
      press.ariaPressed = null;
      press.ariaChecked = String(index === this.chosen);
      return make("div", "rest-row", press, field(number.format(expPerHour(level, way))));
    }));
    list.role = "radiogroup";
    const deal = make("div", "rest-deal");
    const [days, hours, minutes] = clockOf(session.offline);
    const [exp, silver, gold] = [field(""), field(""), field("")];
    const count = (): void => {
      const now = dealOf(level, ways[this.chosen]!, this.time);
      [exp.textContent, silver.textContent, gold.textContent] = [number.format(now.exp), number.format(now.silver), number.format(now.gold)];
    };
    const most = who === "pet" ? Math.floor(hoursOf(session.offline)) : MOST_HOURS;
    const input = Object.assign(make("input"), { type: "number", min: "0", max: String(most), value: String(this.hours), inputMode: "numeric", ariaLabel: "Số giờ muốn nhận", disabled: !this.isPart });
    input.addEventListener("input", () => { this.hours = Math.min(most, Math.max(0, Math.floor(Number(input.value) || 0))); count(); });
    input.addEventListener("change", () => { input.value = String(this.hours); });
    deal.append(row("Thời gian offline", field(String(days)), "ngày", field(String(hours)), "giờ", field(String(minutes)), "phút"));
    if (who === "hero") deal.append(tick("Nhận 1 phần", this.isPart, () => { this.isPart = !this.isPart; this.draw(); }));
    deal.append(row("Thời gian", input, "giờ"), row("Exp sẽ nhận", exp), ...(who === "hero" ? [row("Số tiền trả", silver, "bạc")] : []), row(who === "hero" ? "" : "Số tiền trả", gold, "vàng"));
    const take = button("Nhận", "main", () => this.take());
    take.disabled = this.isBusy || own < LEAST_LEVEL || Math.round(session.offline / 60) <= 0;
    count();
    page.replaceChildren(make("ol", "rest-help scroll", ...HELP[who].map((line) => make("li", "", line))), list, deal, make("div", "rest-deeds", take, button("Đóng", "plain", () => this.close())));
  };
  private take(): void {
    if (this.time <= 0) return this.tell("Thời gian nhận không thể là 0!");
    const { who, chosen, time } = this;
    this.isBusy = true;
    this.draw();
    const taken = takeRest(this.session, who, chosen, time).then(() => { this.hours = 0; this.tell("Đã nhận kinh nghiệm ủy thác."); });
    void attempt(this.session, this.tell, taken, "Nhận kinh nghiệm ủy thác thất bại!").finally(() => { this.isBusy = false; if (this.box) this.draw(); });
  }
}
