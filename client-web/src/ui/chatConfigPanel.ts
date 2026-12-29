/** "Thiết lập chat" of the original, 420x326: the answer a player gives in private talks while away. */
import type { AutoAnswers } from "../game/autoAnswer.ts";
import { showBox } from "./ask.ts";
import { make } from "./dom.ts";
import { box, line, press } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const AQUA = "#1deefb";
export class ChatConfigPanel {
  private box: HTMLElement | undefined;
  private readonly list = make("div", "answers");
  private readonly words = Object.assign(make("textarea"), { ariaLabel: "Thông tin mới" });
  constructor(private readonly answers: AutoAnswers, private readonly ui: HTMLElement) {}

  show(): void {
    if (this.box) return this.close();
    this.box = originalWindow("Thiết lập chat", { width: 420, height: 326 }, () => this.close(), ...this.parts());
    this.box.classList.add("chat-config");
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
  private parts(): readonly HTMLElement[] {
    const { answers } = this;
    const isAway = box("Tự động trả lời khi bận hoặc rời đi!", [25, 40, 269.8, 22], answers.isOn, () => {
      answers.isOn = !answers.isOn;
      isAway.ariaPressed = String(answers.isOn);
    });
    return [
      isAway,
      line("*Khi thoát game rồi đăng nhập lại thì phải thiết lập lại, thông tin thiết lập cũng sẽ mất!", [25, 60, 373, 20], { color: AQUA }),
      at(this.list, 25, 83, 269.8, 155), press("Xóa", [302.8, 83, 83, 23], "plain", () => this.done(answers.drop())),
      line("Thêm thông tin mới, giới hạn 30 ký tự!", [25, 244, 269.8, 20], { color: AQUA }),
      at(this.words, 25, 263, 269.8, 44), press("Thêm", [302.8, 263, 83, 23], "plain", () => this.add()),
    ];
  }
  private add(): void {
    const wrong = this.answers.add(this.words.value.trim());
    if (!wrong) this.words.value = "";
    this.done(wrong);
  }
  private done(wrong: string | undefined): void {
    if (wrong) showBox(this.ui, "Thiết lập chat", wrong);
    this.draw();
  }
  private draw(): void {
    const { answers } = this;
    this.list.replaceChildren(...answers.all.map(({ words }, index) => {
      const isChosen = answers.chosen === index;
      const element = box(words, [12, 12 + index * 28, 248, 24], isChosen, () => { answers.chosen = index; this.draw(); });
      element.role = "radio";
      element.ariaChecked = String(isChosen);
      element.removeAttribute("aria-pressed");
      return element;
    }));
  }
}
