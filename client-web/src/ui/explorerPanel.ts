/** "Huy Chương Mạo Hiểm" in the places of the original (ExplorerMedalPanel): ten medals above, this step and the next one below, all gains at the right. */
import * as game from "../game/explorer.ts";
import type { Explorer, ExplorerData, ExplorerStep } from "../game/explorer.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, showRules } from "./ask.ts";
import { autoPress, isRising } from "./autoRise.ts";
import { explorerData, number } from "./data.ts";
import { make } from "./dom.ts";
import { line, link, press, turner } from "./exact.ts";
import { ground } from "./ground.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const SIZE = { width: 700, height: 436 };
const NAME = "Huy Chương Mạo Hiểm";
const GAINS = 16;
/** Where the ten medals stand. Their names are in the middle below. */
const MEDALS = [26.5, 90.5, 149.5, 211.5, 275.5, 341, 407.5, 474.5, 545.5, 613.5] as const;
const NAME_WIDTH = 72;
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
      if (!isRising() && before !== undefined && this.now.level > before) this.tell(`Đã lên ${this.data!.steps[this.now.level - 1]!.name}.`);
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
    this.body.replaceChildren(ground("explorer", [5, 33, 690, 399]), at(make("div", "well"), 10, 40, 680, 120), at(make("div", "well"), 10, 168, 397, 201), at(make("div", "well"), 415, 168, 275, 258),
      ...data.medals.flatMap((_, index) => this.medal(data, index, now.level)),
      line(current ? `Hiện tại: ${current.name}` : "Thăng cấp huy chương", [39.5, 178, 165, 20]), ...this.stats(current, 37.5, 202),
      Object.assign(turner("right", "", [181, 234, 34.2, 78], () => undefined), { disabled: true }),
      line(next ? `Cấp sau: ${next.name}` : "Đã thăng cấp cao nhất", [239.5, 178, 165, 20]), ...this.stats(next, 239.5, 199),
      line(next ? `Tiến độ cấp sau: ${number.format(now.progress)}/${number.format(next.cost)}` : "MAX", [89.5, 375, 240, 20], { align: "center" }),
      line("Tổng thuộc tính", [438.5, 178, 120, 20], { tag: "h3" }),
      ...gains.map(([prop, one], index) => line(this.words(Number(prop), one), [index < GAINS / 2 ? 438 : 564.5, 201 + (index % (GAINS / 2)) * 20, 124, 20])),
      line(`Điểm thám hiểm: ${number.format(now.points)}`, [429, 396, 165, 20]), link("Quy tắc", [599.5, 396, 66, 22], () => this.tellRules(data)),
      autoPress([14, 398, 54, 23], !next, () => ({ session: this.session, tell: this.tell, over: this.body, name: NAME, rise: { kind: "medal", target: 0 } })),
      hint(press("Tăng bậc thường", [70, 398, 101, 23], "plain", () => game.raise(this.session)), data.tips[0]!),
      hint(press("Tăng bậc vàng", [173, 398, 88, 23], "plain", () => this.ask(0)), data.tips[1]!), hint(press("Tăng bậc cao cấp", [263, 398, 103, 23], "plain", () => this.ask(1)), data.tips[2]!));
  }
  private words(prop: number, one: number): string { return `${this.data!.names[prop] ?? `Thuộc tính ${prop}`} +${amount.format(one)}`; }
  private stats(step: ExplorerStep | undefined, left: number, top: number): readonly HTMLElement[] {
    return (step?.gives ?? []).map(([prop, one], index) => line(this.words(prop, one), [left, top + index * 20, 140, 20]));
  }
  private medal({ medals }: ExplorerData, index: number, level: number): readonly HTMLElement[] {
    const { name, dark, lit, words } = medals[index]!;
    const isWhole = game.isWhole(level, index);
    const picture = Object.assign(make("img"), { src: `/art/icons/${game.isLit(level, index) ? lit : dark}`, alt: name });
    const left = MEDALS[index]!;
    return [at(hint(picture, words.replace("{label}", isWhole ? "Đã nhận" : "Chưa nhận")), left, 59, 60, 60), line(name, [left + 30 - NAME_WIDTH / 2, 130, NAME_WIDTH, 20], { align: "center" })];
  }
  private ask(pick: 0 | 1): void {
    if (!this.data!.steps[this.now!.level]) return this.tell("Đã thăng cấp cao nhất.");
    const gold = game.PRICES[pick];
    if (numberOf(this.session.self, "gold") < gold) return this.tell(`Không đủ vàng, cần ${gold}.`);
    askBox(this.ui, NAME, `Cần ${gold} vàng để thăng cấp huy chương.`, () => game.raiseWithGold(this.session, pick === 1));
  }
  private tellRules({ rules }: ExplorerData): void {
    showRules(this.ui, rules);
  }
}
