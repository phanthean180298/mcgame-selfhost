/** "Vùng Đất Rèn Luyện" in the places of the original (TrialsPassMainPanel, TrialsPassAwardPanel): five floors on a picture, the chosen one at the right, the prizes of the week in a window of their own. */
import "./trialsPanel.css";
import type { Session } from "../game/session.ts";
import * as game from "../game/trials.ts";
import type { Prize, Trials, TrialsData } from "../game/trials.ts";
import { attempt, showRules } from "./ask.ts";
import { trialsData } from "./data.ts";
import { make } from "./dom.ts";
import { line, link, press, tabsAt } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { slot } from "./frame.ts";
import { Grid } from "./grid.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const NAME = "Vùng Đất Rèn Luyện";
const FLOOR_PLACES: readonly (readonly [number, number])[] = [[25, 80], [207, 127], [41, 184], [209, 239], [25, 285]];
const FLOOR_NAMES = ["Không Gian Dũng Khí", "Không Gian Tín Niệm", "Không Gian Luân Hồi", "Không Gian Vận Mệnh", "Không Gian Mê Đồ"];
const [YELLOW, PLAIN_YELLOW] = ["#f6ff0d", "#ffff00"];
/** The left ends of the prizes of the first win. */
const PRIZES = [401, 441, 479, 518, 557];
const STARS = 3;

export class TrialsPanel {
  private box: HTMLElement | undefined;
  private prizes: HTMLElement | undefined;
  private data: TrialsData | undefined;
  private now: Trials | undefined;
  private floor = 0;
  private readonly body = make("div");
  private readonly week = make("div");
  private readonly grid = new Grid("Thưởng tuần", [17, 49, 328, 276], [["Tiến độ", 79], ["Phần thưởng", 249]]);

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.grid.element.classList.add("trials-week");
    session.listen("onUpdateTrialsCharData", (answer) => {
      this.now = game.trialsOf(answer ?? null);
      if (this.box) this.draw();
      if (this.prizes) this.drawWeek();
    });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    [this.data, this.now] = await Promise.all([trialsData(), game.readTrials(this.session)]);
    if (this.box) return;
    this.box = originalWindow(NAME, { width: 620, height: 420 }, () => this.close(), tabsAt(tabRow("Vùng Đất Rèn Luyện", [{ name: "VDRL 1" }], () => undefined), 13, 43, [77]), this.body);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void { this.closeWeek(); dropWindow(this.box); this.box = undefined; }
  private closeWeek(): void { dropWindow(this.prizes); this.prizes = undefined; }

  private draw(): void {
    const [data, now, { floor }] = [this.data!, this.now!, this];
    const { words, first } = data.floors[floor]!;
    const take = press(now.firstTaken[floor] ? "Đã nhận" : "Nhận thưởng", [459, 284, 80, 21], "plain", () => game.takeFirst(this.session, floor));
    take.disabled = !now.won[floor] || now.firstTaken[floor]!;
    const fight = press("Khiêu chiến", [451, 353, 104, 40], "plain", () => this.fight());
    fight.disabled = !game.isOpen(now, floor);
    this.body.replaceChildren(at(Object.assign(make("img", "trials-ground"), { src: `/art/icons/${data.ground}`, alt: "" }), 13, 63, 593, 343),
      ...FLOOR_PLACES.map((_, index) => this.floorAt(now, index)),
      this.gift(), line("Mô tả", [408, 83, 195, 20], { color: YELLOW, align: "center", tag: "h3" }), at(make("p", "trials-words scroll", words), 401, 105, 195, 95),
      line("Phần thưởng lần đầu", [408, 206, 195, 20], { color: YELLOW, align: "center", tag: "h3" }), ...PRIZES.map((left, index) => (first[index] ? this.prize(first[index], [left, 242]) : at(slot(undefined), left, 242))), take,
      line(`Khiêu chiến còn lại: ${now.left}`, [405, 331, 195, 20], { color: YELLOW, align: "center" }), fight,
      link("Giúp đỡ", [284, 347, 67, 17], () => this.tell("Hiện chưa có trợ giúp."), { color: PLAIN_YELLOW }), link("Cách Chơi", [284, 377, 80, 17], () => this.tellRules(data), { color: PLAIN_YELLOW }));
  }
  private floorAt(now: Trials, index: number): HTMLElement {
    const [left, top] = FLOOR_PLACES[index]!;
    const count = now.won[index] ? Math.min(STARS, now.stars[index]!) : 0;
    const stars = Array.from({ length: count }, (_, place) => { const star = make("i", "trials-star"); star.style.left = `${48 + place * 24.5}px`; return star; });
    const button = Object.assign(make("button", `trials-floor floor-${index + 1}`, ...stars), { type: "button", ariaPressed: String(index === this.floor), ariaLabel: `${FLOOR_NAMES[index]}, ${count} sao` });
    button.toggleAttribute("data-shut", !now.won[index]);
    button.addEventListener("click", () => { this.floor = index; this.draw(); });
    return at(button, left, top, 163, 75);
  }
  private gift(): HTMLElement {
    const button = Object.assign(make("button", "trials-gift"), { type: "button", ariaLabel: "Thưởng tuần" });
    button.addEventListener("click", () => this.toggleWeek());
    return at(button, 340, 80, 35, 35);
  }
  private prize([template, count]: Prize, [left, top]: readonly [number, number]): HTMLElement {
    const place = at(make("div", "", slot(undefined)), left, top);
    see(sampleOf({ equipment: false, template, count, bound: true })).then((seen) => place.replaceChildren(hint(slot(seen.item), () => explain(seen)))).catch((error: unknown) => console.warn("A prize could not be shown.", error));
    return place;
  }
  private fight(): void {
    if (Number(this.session.self.level ?? 0) < game.FROM_LEVEL) return this.tell(`Cần cấp ${game.FROM_LEVEL} mới có thể vào ${NAME}.`);
    if (this.now!.left <= 0) return this.tell("Đã hết lượt khiêu chiến hôm nay.");
    game.fight(this.session, this.floor);
  }
  private tellRules({ rules }: TrialsData): void {
    showRules(this.ui, rules);
  }
  private toggleWeek(): void {
    if (this.prizes) return this.closeWeek();
    this.prizes = originalWindow("Thưởng tuần", { width: 363, height: 367 }, () => this.closeWeek(), this.week);
    this.drawWeek();
    showWindow(this.ui, this.prizes);
  }
  private drawWeek(): void {
    const [data, now, week] = [this.data!, this.now!, game.weekOf(Date.now())];
    const best = game.bestOf(now, week);
    const isTaken = now.weekTaken === week;
    const take = press(best > 0 && isTaken ? "Đã nhận" : "Nhận", [283, 339, 59, 21], "plain", () => game.takeWeekly(this.session));
    take.disabled = best === 0 || isTaken;
    this.grid.fill(data.floors.map(({ weekly }, index) => {
      const goods = make("div", "trials-goods", ...weekly.map((prize, place) => this.prize(prize, [place * 38, 1])));
      return { id: String(index), cells: [`1-${index + 1}`, goods] };
    }));
    this.week.replaceChildren(at(make("div", "well"), 7, 39, 348, 294), this.grid.element, line("Mỗi tuần chỉ nhận thưởng 1 lần", [10, 341, 205, 20], { color: YELLOW, align: "center" }), take);
  }
}
