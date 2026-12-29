/** The waiting bar for fishing, herbs and harvests: words, a button that stops the work, and the seconds left. */
import "./gatherBar.css";
import { at, make } from "./dom.ts";

const STEP = 30;
/** A dot more after this many steps. */
const DOT_EVERY = 10;
const MOST_DOTS = 3;

export class GatherBar {
  private readonly words = at(make("output"), 110, 166, 180, 40);
  private readonly fill = make("i");
  private readonly left = make("span");
  private readonly bar = at(make("div", "gather-time", this.fill, this.left), 25, 234, 250, 15);
  private readonly box: HTMLElement;
  private timer = 0;

  constructor(private readonly ui: HTMLElement, quit: () => void) {
    const cancel = Object.assign(at(make("button"), 130, 186, 40, 40), { type: "button", ariaLabel: "Dừng" } as const);
    cancel.addEventListener("click", () => { this.hide(); quit(); });
    this.box = make("section", "gather-bar", this.words, cancel, this.bar);
  }
  /** The bar goes away when it is full, the rest stays until the server says that the work is over. */
  play(hint: string, delay: number): void {
    clearInterval(this.timer);
    const start = performance.now();
    let steps = 0;
    this.bar.hidden = false;
    const draw = (): void => {
      const gone = performance.now() - start;
      this.words.textContent = `${hint}${".".repeat(Math.floor(steps / DOT_EVERY) % (MOST_DOTS + 1))}`;
      this.fill.style.transform = `scaleX(${Math.min(1, gone / Math.max(1, delay))})`;
      this.left.textContent = String(Math.max(0, Math.round((delay - gone) / 10) / 100));
      steps += 1;
      if (gone < delay) return;
      clearInterval(this.timer);
      this.bar.hidden = true;
    };
    draw();
    this.timer = window.setInterval(draw, STEP);
    this.ui.append(this.box);
  }
  hide(): void {
    clearInterval(this.timer);
    this.box.remove();
  }
}
/** A sign at the lower right: crops are ripe on another map. A press puts away the newest news. */
export class RipeSign {
  private news: readonly string[] = [];
  private readonly sign = Object.assign(make("button", "ripe-sign"), { type: "button" } as const);
  constructor(private readonly ui: HTMLElement) {
    this.sign.addEventListener("click", () => { this.news = this.news.slice(0, -1); this.draw(); });
  }
  add(words: string): void { this.news = [...this.news, words]; this.draw(); }
  private draw(): void {
    const newest = this.news.at(-1);
    if (newest === undefined) return this.sign.remove();
    this.sign.title = newest;
    this.sign.ariaLabel = newest;
    this.ui.append(this.sign);
  }
}
