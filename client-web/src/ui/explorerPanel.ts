/** "Huy Chương Mạo Hiểm" in the places of the original (ExplorerMedalPanel): ten medals above, this step and the next one below, all gains at the right. */
import "./explorerPanel.css";
import * as game from "../game/explorer.ts";
import type { Explorer, ExplorerData, ExplorerStep } from "../game/explorer.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { explorerData, number } from "./data.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { panel } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const SIZE = { width: 700, height: 436 };
const NAME = "Huy Chương Mạo Hiểm";
const GAINS = 16;
const [CYAN, YELLOW] = ["#00ffff", "#ffd700"];
const amount = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 });

export class ExplorerPanel {
  private box: HTMLElement | undefined;
  private data: ExplorerData | undefined;
  private now: Explorer | undefined;
  private readonly body = make("div");

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.listen("updateEMPanel", (answer) => {
      const before = this.now?.level;
      this.now = game.explorerOf(answer);
      if (!this.box) return;
      if (before !== undefined && this.now.level > before) this.tell(`Đã lên ${this.data!.steps[this.now.level - 1]!.name}.`);
      this.draw();
    });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    [this.data, this.now] = await Promise.all([explorerData(), game.readExplorer(this.session)]);
    if (this.box) return;
    this.box = originalWindow(NAME, SIZE, () => this.close(), this.body);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void { dropWindow(this.box); this.box = undefined; }

  private draw(): void {
    const [data, now] = [this.data!, this.now!];
    const [current, next] = [data.steps[now.level - 1], data.steps[now.level]];
    const gains = Object.entries(now.gains).filter(([, one]) => one > 0).slice(0, GAINS);
    this.body.replaceChildren(at(make("div", "well thin explorer-sky"), 10, 40, 680, 120), at(make("div", "well thin"), 10, 168, 397, 201), at(make("div", "well thin"), 415, 168, 275, 258),
      ...data.medals.flatMap((_, index) => this.medal(data, index, now.level)),
      line(current ? `Hiện tại: ${current.name}` : "Thăng cấp huy chương", [22, 178, 176, 20], { color: YELLOW }), ...this.stats(current, 22),
      at(make("i", "explorer-arrow"), 188, 252, 20, 36),
      line(next ? `Cấp sau: ${next.name}` : "Đã thăng cấp cao nhất", [220, 178, 180, 20], { color: YELLOW }), ...this.stats(next, 220),
      line(`Tiến độ cấp sau: ${next ? `${number.format(now.progress)}/${number.format(next.cost)}` : "MAX"}`, [90, 375, 240, 20], { align: "center" }),
      line("Tổng thuộc tính", [430, 178, 120, 20], { color: YELLOW, tag: "h3" }),
      ...gains.map(([prop, one], index) => line(this.words(Number(prop), one), [index < GAINS / 2 ? 425 : 556, 201 + (index % (GAINS / 2)) * 20, 131, 20], { color: CYAN, size: 11 })),
      line(`Điểm thám hiểm: ${number.format(now.points)}`, [429, 396, 165, 20]), press("Quy tắc", [604, 396, 72, 22], "plain", () => this.showRules(data)),
      hint(press("Tăng bậc thường", [50, 398, 109, 23], "main", () => game.raise(this.session)), data.tips[0]!),
      hint(press("Tăng bậc vàng", [163, 398, 97, 23], "plain", () => this.ask(0)), data.tips[1]!), hint(press("Tăng bậc cao cấp", [264, 398, 111, 23], "plain", () => this.ask(1)), data.tips[2]!));
  }
  private words(prop: number, one: number): string { return `${this.data!.names[prop] ?? `Thuộc tính ${prop}`} +${amount.format(one)}`; }
  private stats(step: ExplorerStep | undefined, left: number): readonly HTMLElement[] {
    return (step?.gives ?? []).map(([prop, one], index) => line(this.words(prop, one), [left, 201 + index * 20, 164, 20], { color: CYAN }));
  }
  private medal({ medals }: ExplorerData, index: number, level: number): readonly HTMLElement[] {
    const { name, dark, lit, words } = medals[index]!;
    const isWhole = game.isWhole(level, index);
    const picture = Object.assign(make("img"), { src: `/art/icons/${game.isLit(level, index) ? lit : dark}`, alt: name });
    const left = 18 + index * 66.5;
    return [at(hint(picture, words.replace("{label}", isWhole ? "Đã nhận" : "Chưa nhận")), left, 55, 60, 60), line(name, [left - 3, 126, 66, 20], { align: "center", ...(isWhole ? { color: YELLOW } : {}) })];
  }
  private ask(pick: 0 | 1): void {
    if (!this.data!.steps[this.now!.level]) return this.tell("Đã thăng cấp cao nhất.");
    const gold = game.PRICES[pick];
    if (numberOf(this.session.self, "gold") < gold) return this.tell(`Không đủ vàng, cần ${gold}.`);
    askBox(this.ui, NAME, `Cần ${gold} vàng để thăng cấp huy chương.`, "Tăng bậc", () => game.raiseWithGold(this.session, pick === 1));
  }
  private showRules({ rules }: ExplorerData): void {
    const box = panel("Quy tắc", () => box.remove(), make("p", "crystal-rules", rules));
    this.ui.append(box);
  }
}
