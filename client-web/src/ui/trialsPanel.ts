/** "Vùng Đất Rèn Luyện" in the places of the original (TrialsPassMainPanel, TrialsPassAwardPanel): five floors on a picture, the chosen one at the right, the prizes of the week in a window of their own. */
import "./ghostPanel.css";
import "./trialsPanel.css";
import type { Session } from "../game/session.ts";
import * as game from "../game/trials.ts";
import type { Prize, Trials, TrialsData } from "../game/trials.ts";
import { attempt } from "./ask.ts";
import { trialsData } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, type Spot } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { panel, slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const NAME = "Vùng Đất Rèn Luyện";
const FLOOR_PLACES: readonly (readonly [number, number])[] = [[25, 80], [207, 127], [41, 184], [209, 239], [25, 285]];
const YELLOW = "#ffff00";

export class TrialsPanel {
  private box: HTMLElement | undefined;
  private prizes: HTMLElement | undefined;
  private data: TrialsData | undefined;
  private now: Trials | undefined;
  private floor = 0;
  private readonly body = make("div");
  private readonly week = make("div");

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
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
    this.box = originalWindow(NAME, { width: 620, height: 420 }, () => this.close(), this.body);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void { this.closeWeek(); dropWindow(this.box); this.box = undefined; }
  private closeWeek(): void { dropWindow(this.prizes); this.prizes = undefined; }

  private draw(): void {
    const [data, now, { floor }] = [this.data!, this.now!, this];
    const { words, first } = data.floors[floor]!;
    const take = press(now.firstTaken[floor] ? "Đã nhận" : "Nhận thưởng", [459, 284, 82, 21], "plain", () => game.takeFirst(this.session, floor));
    take.disabled = !now.won[floor] || now.firstTaken[floor]!;
    const fight = press("Khiêu chiến", [451, 353, 104, 40], "main", () => this.fight(), 15);
    fight.disabled = !game.isOpen(now, floor);
    this.body.replaceChildren(at(Object.assign(make("img", "trials-ground"), { src: `/art/icons/${data.ground}`, alt: "" }), 13, 63, 593, 343), line("VDRL 1", [18, 43, 77, 20], { color: YELLOW }),
      ...FLOOR_PLACES.map((_, index) => this.floorAt(now, index)),
      hint(press("Quà", [335, 80, 45, 35], "plain", () => this.toggleWeek()), "Thưởng tuần"),
      line("Mô tả", [408, 83, 195, 20], { color: YELLOW, tag: "h3" }), at(make("p", "ghost-rules scroll", words), 399, 105, 200, 95),
      line("Phần thưởng lần đầu", [408, 206, 195, 20], { color: YELLOW, tag: "h3" }), ...first.map((prize, index) => this.prize(prize, [401 + index * 39, 242])), take,
      line(`Khiêu chiến còn lại: ${now.left}`, [405, 331, 195, 20]), fight, press("Cách chơi", [284, 375, 77, 20], "plain", () => this.showRules(data)));
  }
  private floorAt(now: Trials, index: number): HTMLElement {
    const [left, top] = FLOOR_PLACES[index]!;
    const button = Object.assign(make("button", "trials-floor", make("span", "", `Tầng ${index + 1}`), make("i", "", "★".repeat(now.stars[index]!))), { type: "button", ariaPressed: String(index === this.floor), ariaLabel: `Tầng ${index + 1}, ${now.stars[index]} sao` });
    button.toggleAttribute("data-shut", !game.isOpen(now, index));
    button.addEventListener("click", () => { this.floor = index; this.draw(); });
    return at(button, left, top, 163, 75);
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
  private showRules({ rules }: TrialsData): void {
    const box = panel("Cách chơi", () => box.remove(), make("p", "crystal-rules", rules));
    this.ui.append(box);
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
    const take = press(best > 0 && isTaken ? "Đã nhận" : "Nhận thưởng", [262, 339, 82, 21], "main", () => game.takeWeekly(this.session));
    take.disabled = best === 0 || isTaken;
    const head: readonly (readonly [string, Spot])[] = [["Tiến độ", [22, 50, 75, 18]], ["Phần thưởng", [101, 50, 200, 18]]];
    this.week.replaceChildren(at(make("div", "well"), 7, 39, 348, 294), ...head.map(([words, spot]) => line(words, spot, { color: YELLOW })),
      ...data.floors.flatMap(({ weekly }, index) => [line(`1-${index + 1}`, [22, 77 + index * 36, 70, 20], index + 1 === best ? { color: "#00ff00" } : {}), ...weekly.map((prize, place) => this.prize(prize, [97 + place * 38, 70 + index * 36]))]),
      line("Mỗi tuần chỉ nhận thưởng 1 lần", [16, 341, 240, 20], { color: YELLOW }), take);
  }
}
