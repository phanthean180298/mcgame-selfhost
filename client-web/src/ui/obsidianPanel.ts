/** "Hắc Diệu Thạch Trận" in the places of the original (HeiYaoShiPanel): the figure at the left, all gains at the right, ten small figures below. */
import "./obsidianPanel.css";
import * as game from "../game/obsidian.ts";
import type { FigureData, Obsidian, ObsidianData } from "../game/obsidian.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { number, obsidianData } from "./data.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { panel } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const SIZE = { width: 750, height: 530 };
const [FIELD_WIDE, FIELD_TALL] = [525, 350];
const IN_VIEW = 5;
const YELLOW = "#ffd700";
const DRAWING = "http://www.w3.org/2000/svg";
const NAME = "Hắc Diệu Thạch Trận";

/** A figure with its lit triangles and lines, without the corners. */
function drawing({ corners, lines, areas }: FigureData, lit: ReadonlySet<number>): SVGSVGElement {
  const part = (kind: string, parts: Readonly<Record<string, string>>): SVGElement => {
    const one = document.createElementNS(DRAWING, kind);
    for (const [name, value] of Object.entries(parts)) one.setAttribute(name, value);
    return one;
  };
  const spots = (ids: readonly number[]): string => ids.map((id) => corners[id - 1]!.slice(0, 2).join(",")).join(" ");
  const picture = part("svg", { viewBox: `0 0 ${FIELD_WIDE} ${FIELD_TALL}`, "aria-hidden": "true" }) as SVGSVGElement;
  picture.append(...areas.map((area) => part("polygon", { points: spots(area.corners), class: game.isLit(area.corners, lit) ? "lit" : "" })),
    ...lines.map((ends) => part("polyline", { points: spots(ends), class: game.isLit(ends, lit) ? "lit" : "" })));
  return picture;
}

export class ObsidianPanel {
  private box: HTMLElement | undefined;
  private data: ObsidianData | undefined;
  private now: Obsidian | undefined;
  private at = 0;
  private first = 0;
  private isBusy = false;
  private readonly body = make("div");
  private readonly draw = (): void => { if (this.box && this.data && this.now) this.drawAll(this.data, this.now); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    [this.data, this.now] = await Promise.all([obsidianData(), game.readObsidian(this.session)]);
    if (this.box) return;
    this.choose(Math.min(this.now.figure, this.data.figures.length - 1));
    this.box = originalWindow(NAME, SIZE, () => this.close(), this.body);
    this.session.selfChanged.add(this.draw);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    this.session.selfChanged.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private choose(at: number): void { this.at = at; this.first = Math.floor(at / IN_VIEW) * IN_VIEW; this.draw(); }
  private turn(step: number): void { this.first = Math.max(0, Math.min(this.data!.figures.length - IN_VIEW, this.first + step * IN_VIEW)); this.draw(); }

  private drawAll(data: ObsidianData, now: Obsidian): void {
    const figure = data.figures[this.at]!;
    const lit = game.litIn(this.at, now, figure);
    const field = make("div", "well thin obsidian-field", drawing(figure, lit), ...this.areaTips(figure, lit), ...figure.corners.map((_, index) => this.corner(figure, index, lit, now)));
    this.body.replaceChildren(at(field, 10, 40, FIELD_WIDE, FIELD_TALL), this.wholeSign(figure, now), at(make("div", "well thin"), 541, 40, 199, 470),
      ...game.STONES.map(({ stock, name }, index) => line(`${name}: ${number.format(numberOf(this.session.self, stock))}`, [552, 60 + index * 19, 184, 20], { color: YELLOW })),
      line("Thuộc tính tăng", [552, 105, 176, 23], { color: YELLOW, align: "center", tag: "h3" }),
      ...game.STATS.flatMap(([prop, name], index) => [line(name, [556, 135 + index * 21, 110, 20]), line(game.amountOf(prop, now.gains[prop] ?? 0), [660, 135 + index * 21, 72, 20], { color: "#00ffff", align: "right" })]),
      press("Cách chơi", [600, 476, 80, 22], "plain", () => this.showRules(data)),
      press("<", [10, 435, 22, 41], "plain", () => this.turn(-1)), press(">", [513, 435, 22, 41], "plain", () => this.turn(1)),
      ...data.figures.slice(this.first, this.first + IN_VIEW).map((one, index) => this.small(one, this.first + index, 34 + index * 96, now)));
  }
  private stageOf(at: number): string { return `Hình ${(at % game.STAGE) + 1}, giai đoạn ${at < game.STAGE ? 1 : 2}`; }
  private stateOf(at: number, { figure }: Obsidian): string { return at < figure ? "đã hoàn thành" : at === figure ? "đang mở" : "chưa mở"; }
  private small(figure: FigureData, index: number, left: number, now: Obsidian): HTMLElement {
    const one = make("button", `obsidian-small${index > now.figure ? " shut" : ""}`, drawing(figure, game.litIn(index, now, figure)), make("span", "", String(index + 1)));
    one.type = "button";
    one.ariaPressed = String(index === this.at);
    one.ariaLabel = `${this.stageOf(index)}, ${this.stateOf(index, now)}`;
    one.addEventListener("click", () => this.choose(index));
    return at(hint(one, `${this.stageOf(index)}\n${this.stateOf(index, now)}`), left, 403, 92, 97);
  }
  private wholeSign(figure: FigureData, now: Obsidian): HTMLElement {
    const isDone = this.at < now.figure;
    const sign = make("span", `obsidian-whole${isDone ? " lit" : ""}`, isDone ? "Đã đủ" : "Thưởng cả hình");
    return at(hint(sign, `${isDone ? "Đã kích hoạt cả hình này:" : "Kích hoạt cả hình này nhận thêm:"}\n${game.wordsFor(figure.whole)}`), 459, 50, 66, 44);
  }
  private areaTips({ corners, areas }: FigureData, lit: ReadonlySet<number>): readonly HTMLElement[] {
    return areas.map((area) => {
      const spots = area.corners.map((id) => corners[id - 1]!);
      const middle = (axis: 0 | 1): number => spots.reduce((sum, spot) => sum + spot[axis], 0) / spots.length;
      return at(hint(make("span", "obsidian-area"), `${game.isLit(area.corners, lit) ? "Đã kích hoạt" : "Chưa kích hoạt"}\n${game.wordsFor(area.gives)}`), middle(0) - 15, middle(1) - 15, 30, 30);
    });
  }
  private corner({ corners }: FigureData, index: number, lit: ReadonlySet<number>, now: Obsidian): HTMLElement {
    const [left, top, stones, gold] = corners[index]!;
    const isOn = lit.has(index + 1);
    const one = make("button", `obsidian-corner${isOn ? " lit" : ""}`);
    one.type = "button";
    one.disabled = this.isBusy;
    one.ariaLabel = `Góc ${index + 1}, ${isOn ? "đã kích hoạt" : `cần ${stones} ${game.stoneOf(this.at).name}`}`;
    if (!isOn) one.addEventListener("click", () => this.ask(index + 1, stones, gold, now));
    return at(isOn ? one : hint(one, `Chưa kích hoạt\nCần ${stones} ${game.stoneOf(this.at).name}`), left - 13, top - 13, 26, 26);
  }
  private ask(corner: number, stones: number, gold: number, { figure }: Obsidian): void {
    if (this.at !== figure) return this.tell("Hãy kích hoạt xong hình trước đã.");
    const { stock, name } = game.stoneOf(this.at);
    const { self } = this.session;
    const withGold = numberOf(self, stock) < stones;
    if (withGold && numberOf(self, "gold") < gold) return this.tell(`Không đủ ${name}, cần ${stones}.`);
    askBox(this.ui, NAME, withGold ? `Không đủ ${name}, xác nhận dùng ${gold} vàng kích hoạt góc này?` : `Xác nhận dùng ${stones} ${name} kích hoạt góc này?`, "Kích hoạt", () => this.light(corner, withGold));
  }
  private light(corner: number, withGold: boolean): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.draw();
    const done = game.lightCorner(this.session, corner, withGold).then(() => game.readObsidian(this.session)).then((next) => {
      const isWhole = next.figure !== this.now?.figure;
      this.now = next;
      if (isWhole) { this.tell(`Đã kích hoạt cả ${this.stageOf(this.at).toLowerCase()}.`); this.choose(Math.min(next.figure, this.data!.figures.length - 1)); }
    });
    void attempt(this.session, this.tell, done, "Chưa kích hoạt được góc này.").finally(() => { this.isBusy = false; this.draw(); });
  }
  private showRules({ rules }: ObsidianData): void {
    const box = panel("Cách chơi", () => box.remove(), make("p", "crystal-rules", rules));
    this.ui.append(box);
  }
}
