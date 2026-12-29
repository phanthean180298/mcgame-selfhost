/** What the eight games of "Đại Tiệc Pháp Thuật" share: a window of their own that asks the server for the board of the day. */
import "./fairGames.css";
import type { FairData } from "../game/fair.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { askBox, attempt } from "./ask.ts";
import { fairData } from "./data.ts";
import { coloured } from "./colouredWords.ts";
import { make } from "./dom.ts";
import { line, press, type Spot } from "./exact.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow, type Size } from "./original.ts";

/** Pictures from the files of the games are drawings, the others are small pictures. */
export const drawing = (name: string): string => `/art/fair/${name}.svg`;
export const photo = (name: string): string => `/art/fair/${name}.png`;
export const picture = (source: string, words = "", kind = ""): HTMLImageElement => Object.assign(make("img", kind), { src: source, alt: words, draggable: false });
export const OVER = "Trò chơi đã kết thúc!";
const FAILED = "Chưa thực hiện được.";
export const NOTE = "onSystemSay";

export abstract class FairGame {
  protected data!: FairData;
  protected box: HTMLElement | undefined;
  private isBusy = false;
  private readonly body = make("div");

  constructor(readonly name: string, private readonly size: Size, protected readonly session: Session, protected readonly ui: HTMLElement, protected readonly tell: (words: string) => void) {}
  /** Asks for the board. */
  protected abstract begin(): void;
  /** What the window shows, or nothing while the board is on its way. */
  protected abstract inside(): readonly Node[] | undefined;
  protected stop(): void { /* Most games have nothing that runs on its own. */ }

  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${this.name}.`);
  }
  protected close(): void { this.stop(); dropWindow(this.box); this.box = undefined; }
  private async open(): Promise<void> {
    this.data = await fairData();
    if (this.box) return;
    this.isBusy = false;
    this.body.replaceChildren();
    this.box = originalWindow(this.name, this.size, () => this.close(), this.body);
    this.box.classList.add("fair-game");
    showWindow(this.ui, this.box);
    this.begin();
  }
  protected draw(): void {
    const inside = this.box && this.inside();
    if (inside) this.body.replaceChildren(...inside);
  }
  /** News of the server about this game. Nobody listens while the window is shut. */
  protected hear(call: string, done: (news: Value | undefined) => void): void { this.session.listen(call, (news) => { if (this.box) done(news); }); }
  /** One call at a time. */
  protected ask(asked: () => Promise<unknown>): void {
    if (this.isBusy) return;
    this.isBusy = true;
    void attempt(this.session, this.tell, asked(), FAILED).finally(() => { this.isBusy = false; this.draw(); });
  }
  protected sure(words: string, done: () => void): void { askBox(this.ui, this.name, words, done); }
  protected rules(words: string, spot: Spot): HTMLElement { return at(make("p", "fair-rules scroll", ...coloured(words)), ...spot); }
  protected plus(spot: readonly [left: number, top: number], words: string, done: () => void): HTMLElement { return Object.assign(hint(press("+", [...spot, 18, 18], "plain", done), words), { ariaLabel: words }); }
  /** The right side of the farm, the scale and the cube: the points of the day, the tool with its number, and the rules. */
  protected side(score: number, tool: string, rules: string, ...inside: readonly HTMLElement[]): readonly HTMLElement[] {
    return [at(make("div", "well"), 412, 35, 140, 173), line(`Điểm hôm nay: ${score}`, [418, 43, 129, 20]), at(make("hr"), 432, 65, 100, 1), line(tool, [418, 74, 129, 20], { align: "center", color: "#ffe45c" }), ...inside,
      at(make("div", "well"), 412, 216, 140, 190), this.rules(rules, [417, 221, 130, 180])];
  }
}
