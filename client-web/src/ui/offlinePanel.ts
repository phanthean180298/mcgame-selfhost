/** The window "Ủy thác offline" of the original: experience for the time away, for the character and for the pet that fights. */
import "./offlinePanel.css";
import { numberOf } from "../game/hero.ts";
import { clockOf, dealOf, expPerHour, hoursOf, LEAST_LEVEL, MOST_HOURS, takeRest, WAYS, type Rester } from "../game/offline.ts";
import { idOf, isFighting, type Pet } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { attempt, showBox } from "./ask.ts";
import { make } from "./dom.ts";
import { box, line, press, shown, stepper, tabsAt, type Spot } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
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
const PALE = "#fffcad";
/** The two pages of the original differ by a few dots. */
interface Places {
  readonly fields: number; readonly title: Spot; readonly buttons: readonly [number, number];
  readonly clock: readonly (readonly [field: Spot, words: string, place: Spot])[];
  readonly time: Spot; readonly hours: Spot; readonly unit: Spot; readonly exp: Spot; readonly gold: Spot; readonly goldUnit: Spot; readonly pay: Spot;
}
const PLACES: Readonly<Record<Rester, Places>> = {
  hero: {
    fields: 168, title: [110, 148, 130, 21], buttons: [165, 275],
    clock: [[[327, 167, 30, 19], "ngày", [357, 167, 26, 21]], [[383, 167, 32, 19], "giờ", [415, 167, 24, 21]], [[439, 167, 32, 19], "phút", [473, 167, 32, 21]]],
    time: [329, 194, 65, 21], hours: [394, 193, 84, 22], unit: [478, 193, 26, 21], exp: [327.8, 220, 153.2, 21], gold: [328, 272, 120, 20], goldUnit: [450, 275, 34, 21], pay: [260, 247, 65, 21],
  },
  pet: {
    fields: 168, title: [110, 150, 130, 21], buttons: [153, 263],
    clock: [[[327, 167, 30, 19], "ngày", [357, 167, 24, 21]], [[379, 167, 32, 19], "giờ", [411, 167, 20, 21]], [[431, 167, 32, 19], "phút", [463, 167, 32, 21]]],
    time: [260, 193, 65, 21], hours: [327, 189, 102, 22], unit: [431, 190, 26, 21], exp: [327, 219, 153.2, 21], gold: [327, 246, 120, 20], goldUnit: [447, 246, 34, 21], pay: [260, 246, 65, 21],
  },
};
const STEP = 26;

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
    const tabs = tabRow("Ủy thác", [{ name: "Ủy thác nhân vật" }, ...(this.pet ? [{ name: "Ủy thác pet hiện tại" }] : [])], (index) => this.show(index === 0 ? "hero" : "pet"));
    this.box = originalWindow("Ủy thác offline", isUpright() ? { width: 330, height: 545 } : { width: 540, height: 430 }, () => this.close(), tabsAt(tabs, 25, 40, [70, 90]), this.page);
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
    const [ways, places] = [WAYS[who], PLACES[who]];
    const list = make("div", "rest-ways", line("Exp nhận mỗi giờ", places.title, { color: PALE, tag: "h3" }), ...ways.flatMap((way, index) => {
      const choice = box(way.name, [22, 169 + STEP * index, 86, 18], index === this.chosen, () => { this.chosen = index; this.draw(); });
      choice.role = "radio";
      choice.ariaPressed = null;
      choice.ariaChecked = String(index === this.chosen);
      const exp = shown([111, places.fields + STEP * index, 130, 21]);
      exp.textContent = String(expPerHour(level, way));
      return [choice, exp];
    }));
    list.role = "radiogroup";
    const [exp, silver, gold] = [shown(places.exp), shown([328, 246, 120, 20], "left"), shown(places.gold, "left")];
    const count = (): void => {
      const now = dealOf(level, ways[this.chosen]!, this.time);
      [exp.textContent, silver.textContent, gold.textContent] = [String(now.exp), String(now.silver), String(now.gold)];
    };
    const most = who === "pet" ? Math.floor(hoursOf(session.offline)) : MOST_HOURS;
    const hours = stepper(places.hours, "Số giờ muốn nhận", this.hours, most, (value) => { this.hours = value; count(); });
    hours.classList.toggle("off", !this.isPart);
    hours.toggleAttribute("inert", !this.isPart);
    const clock = clockOf(session.offline).flatMap((amount, index) => {
      const [place, words, after] = places.clock[index]!;
      const field = shown(place);
      field.textContent = String(amount);
      return [field, line(words, after, { color: PALE })];
    });
    const deal = make("div", "rest-deal",
      line("Thời gian offline", [260, 167, 65, 21], { color: PALE }), ...clock,
      ...(who === "hero" ? [box("Nhận 1 phần", [248, 195, 80, 18], this.isPart, () => { this.isPart = !this.isPart; this.draw(); }), silver, line("bạc", [450, 247, 35, 21], { color: PALE })] : []),
      line("Thời gian", places.time, { color: PALE }), hours, line("giờ", places.unit, { color: PALE }),
      line("Exp sẽ nhận", [260, places.exp[1] + 1, 66, 21], { color: PALE }), exp, line("Số tiền trả", places.pay, { color: PALE }), gold, line("vàng", places.goldUnit, { color: PALE }));
    const [takeAt, closeAt] = places.buttons;
    const take = press("Nhận", [takeAt, 307, 68, 23], "plain", () => this.take());
    take.disabled = this.isBusy || own < LEAST_LEVEL || Math.round(session.offline / 60) <= 0;
    count();
    const help = at(make("div", "area rest-help", make("ol", "scroll", ...HELP[who].map((words) => make("li", "", words)))), 10, 10);
    page.replaceChildren(help, list, deal, make("div", "rest-deeds", take, press("Đóng", [closeAt, 307, 68, 23], "plain", () => this.close())));
  };
  private take(): void {
    if (this.time <= 0) return this.tell("Thời gian nhận không thể là 0!");
    const { who, chosen, time } = this;
    this.isBusy = true;
    this.draw();
    const taken = takeRest(this.session, who, chosen, time).then(() => { this.hours = 0; this.tell("Đã nhận kinh nghiệm ủy thác."); });
    void attempt(this.session, (words) => showBox(this.ui, "Ủy thác", words), taken, "Nhận kinh nghiệm ủy thác thất bại!").finally(() => { this.isBusy = false; if (this.box) this.draw(); });
  }
}
