/** "Kiếp Nạn Vô Ưu" in the places of the original (NineBossPanel). */
import "./nineBossPanel.css";
import { FLOORS, mayFight, nineBossOf, PRIZE_GOLD, type NineBoss, type NineBossData } from "../game/nineBoss.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { nineBossData } from "./data.ts";
import { make } from "./dom.ts";
import { press, tabsAt } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const NAME = "Kiếp Nạn Vô Ưu";
const [FREE, PAID, HIGHEST] = [2, 1, 10];

export class NineBossPanel {
  private box: HTMLElement | undefined;
  private data: NineBossData | undefined;
  private now: NineBoss = { top: 0, today: 0, isTaken: false };
  private readonly picture = Object.assign(make("img", "nine-boss-picture"), { alt: "" });
  private readonly words = make("p", "nine-boss-words scroll");
  private readonly buttons = make("div");

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private close(): void { dropWindow(this.box); this.box = undefined; }
  private async open(): Promise<void> {
    const [data, answer] = await Promise.all([nineBossData(), this.session.ask("initNineFloorPanel")]);
    if (this.box) return;
    [this.data, this.now] = [data, nineBossOf(answer)];
    const names = ["Quy Tắc", ...data.floors.map((_, index) => `T.${index + 1}`)];
    this.box = originalWindow(NAME, { width: 495, height: 467 }, () => this.close(), at(make("div", "well"), 15, 34, 335, 308), at(this.picture, 20, 38, 325, 300), this.buttons,
      tabsAt(tabRow(NAME, names.map((name) => ({ name })), (floor) => this.show(floor)), 20, 344, [76, ...data.floors.map(() => 40)]), at(this.words, 12, 370, 471, 88));
    this.show(0);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private show(floor: number): void {
    const { rules, floors } = this.data!;
    this.picture.src = `/art/icons/${floors[Math.max(0, floor - 1)]!.picture}`;
    this.words.textContent = floor === 0 ? rules : floors[floor - 1]!.words;
    this.words.scrollTop = 0;
  }
  private draw(): void {
    const { now } = this;
    const fights = Array.from({ length: FLOORS }, (_, index) => {
      const button = press(`Khiêu chiến tầng ${index + 1}`, [362, 39 + index * 31, 118, 23], "main", () => { this.close(); this.session.sendOnly("attachThisFloorBoss", index + 1); });
      button.disabled = !mayFight(now, index + 1);
      return button;
    });
    const [take, buy] = [press("Nhận", [356, 317, 51, 21], "main", () => this.askTake()), press("Trực tiếp nhận", [411, 317, 74, 21], "main", () => this.askBuy())];
    take.disabled = now.isTaken || now.today === 0;
    buy.disabled = now.isTaken || now.top === 0;
    this.buttons.replaceChildren(...fights, take, buy);
  }
  private askTake(): void { askBox(this.ui, NAME, `Mỗi ngày chỉ được nhận thưởng 1 lần, bạn xác nhận nhận thưởng tầng ${this.now.today}?`, "Nhận", () => this.take(this.now.today, FREE)); }
  private askBuy(): void { askBox(this.ui, NAME, `Trực tiếp nhận thưởng tầng cao nhất cần tiêu hao ${PRIZE_GOLD} vàng, bạn xác nhận trực tiếp nhận thưởng tầng ${this.now.top}?`, "Nhận", () => this.take(HIGHEST, PAID)); }
  private take(floor: number, way: number): void {
    void attempt(this.session, this.tell, this.session.askUnless("onSystemSay", "getNineBossAward", floor, way).then((answer) => { this.now = nineBossOf(answer); if (this.box) this.draw(); }), "Chưa nhận được thưởng.");
  }
}
