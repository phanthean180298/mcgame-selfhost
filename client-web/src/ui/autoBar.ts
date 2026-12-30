/** The small box of the quest assistant: what it does now, with pause and stop, while its window is closed. A press on the words opens the window, and the whole box can be dragged (dragBox.ts). */
import "./autoBar.css";
import type { Auto } from "../auto.ts";
import { make } from "./dom.ts";
import { makeDraggable } from "./dragBox.ts";

const button = (words: string, press: () => void): HTMLButtonElement => {
  const one = Object.assign(make("button", "word-btn", words), { type: "button" } as const);
  one.addEventListener("click", press);
  return one;
};

export class AutoBar {
  private readonly words = make("span");
  /** The buttons stay the same ones, because the words change often, also between press and release. */
  private readonly pause = button("Tạm dừng", () => { if (this.auto.state === "held") this.auto.resume(); else this.auto.hold("Đã tạm dừng."); });
  private readonly box: HTMLElement;
  private readonly place: () => void;

  constructor(private readonly auto: Auto, private readonly ui: HTMLElement, name: string, open: () => void) {
    const about = Object.assign(make("button", "auto-bar-words", make("b", "", name), this.words), { type: "button", title: `Mở bảng ${name}` } as const);
    about.addEventListener("click", open);
    this.box = make("section", "auto-bar", about, make("div", "auto-deeds", this.pause, button("Dừng", () => this.auto.stop())));
    this.box.ariaLabel = name;
    this.place = makeDraggable(this.box, "assistant");
  }
  show(isWindowOpen: boolean): void {
    if (isWindowOpen || this.auto.state === "off") return this.box.remove();
    this.words.textContent = this.auto.words;
    this.pause.textContent = this.auto.state === "held" ? "Tiếp tục" : "Tạm dừng";
    if (this.box.isConnected) return;
    this.ui.append(this.box);
    this.place();
  }
}
