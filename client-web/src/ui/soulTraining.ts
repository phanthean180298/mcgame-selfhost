/** "Luyện hồn" in the places of the original (TrainSoulPanel): what the soul gives now, what the next level gives, and how far it is. */
import "./furnacePanel.css";
import * as game from "../game/furnace.ts";
import type { FurnaceData, SoulStep } from "../game/furnace.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { furnaceData, number } from "./data.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { panel } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const NAME = "Luyện hồn";
const [YELLOW, CYAN] = ["#ffff00", "#00ffff"];
const amount = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

export class SoulTraining {
  private box: HTMLElement | undefined;
  private data: FurnaceData | undefined;
  private readonly body = make("div");
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.selfChanged.add(() => { if (this.box) this.draw(); });
  }
  toggle(): void {
    if (this.box) { dropWindow(this.box); this.box = undefined; return; }
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    this.data = await furnaceData();
    if (this.box) return;
    this.box = originalWindow(NAME, { width: 460, height: 450 }, () => this.toggle(), this.body);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private draw(): void {
    const { steps, rules } = this.data!;
    const [level, exp] = [numberOf(this.session.self, "trainSoulLvl"), numberOf(this.session.self, "trainSoulExp")];
    const next = steps[level];
    const need = next?.need ?? steps.at(-1)!.need;
    const now = next ? Math.min(exp, need) : need;
    const fill = make("i");
    fill.style.transform = `scaleX(${need > 0 ? now / need : 0})`;
    this.body.replaceChildren(at(make("div", "well"), 15, 40, 430, 395),
      line("Kết tinh thần bí：", [25, 50, 110, 20], { color: YELLOW }), line(number.format(numberOf(this.session.self, "mysteryCrystal")), [135, 50, 160, 20]),
      line(`Lv${level}`, [130, 120, 200, 44], { size: 28, align: "center", color: "#ffdf71" }),
      ...this.gains("Thuộc tính hiện tại", steps[level - 1], 25, "Thuộc tính nhận sau thăng cấp"), line("➩", [218, 274, 24, 26], { size: 20, color: "#ffd700", align: "center" }), ...this.gains("Thuộc tính cấp kế", next, 245, "Đã đạt cấp cao nhất"),
      line(`Lv${level}`, [70, 366, 50, 20], { align: "right" }), at(make("div", "soul-bar", fill, make("b", "", `Tiến độ：${number.format(now)}/${number.format(need)}`)), 125, 367, 250, 17),
      press(NAME, [197, 395, 67, 23], "main", () => this.train()),
      press("Cách chơi", [365, 397, 70, 20], "plain", () => { const box = panel("Cách chơi", () => box.remove(), make("p", "crystal-rules", rules[2])); this.ui.append(box); }));
  }
  private gains(title: string, step: SoulStep | undefined, left: number, none: string): readonly HTMLElement[] {
    return [at(make("div", "well thin"), left, 225, 190, 125), line(title, [left, 235, 190, 20], { align: "center", color: YELLOW }),
      ...(step ? step.gives.map(([prop, one], index) => line(`${this.data!.names[prop] ?? prop}+${amount.format(one)}`, [left + (index % 2 ? 97 : 8), 255 + Math.floor(index / 2) * 18, 89, 18], { size: 11, color: CYAN })) : [line(none, [left, 285, 190, 20], { align: "center" })])];
  }
  private train(): void {
    const { self } = this.session;
    if (numberOf(self, "level") < game.FROM_LEVEL) return this.tell(`Cấp ${game.FROM_LEVEL} trở lên mới Luyện Hồn được.`);
    if (numberOf(self, "trainSoulLvl") >= game.TOP) return this.tell("Đã đạt cấp cao nhất, không thể tiếp tục Luyện Hồn.");
    if (numberOf(self, "mysteryCrystal") <= 0) return this.tell("Chưa có Kết Tinh Thần Bí.");
    void attempt(this.session, this.tell, game.trainSoul(this.session), "Chưa luyện được.");
  }
}
