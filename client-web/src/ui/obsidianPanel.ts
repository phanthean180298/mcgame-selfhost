/** "Hắc Diệu Thạch Trận" in the places of the original (HeiYaoShiPanel): the figure at the left, all gains at the right, ten small figures below. */
import "./obsidianPanel.css";
import * as game from "../game/obsidian.ts";
import type { FigureData, Obsidian, ObsidianData } from "../game/obsidian.ts";
import { OBSIDIAN_SIGNS, OBSIDIAN_SMALL } from "../game/grounds.ts";
import { numberOf } from "../game/hero.ts";
import type { Bonus } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { attempt, showRules } from "./ask.ts";
import { number, obsidianData } from "./data.ts";
import { make } from "./dom.ts";
import { line, lines, link, press, rule } from "./exact.ts";
import { ground } from "./ground.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const SIZE = { width: 750, height: 530 };
const ASKED = { width: 230, height: 110 };
const IN_VIEW = 5;
const [YELLOW, CYAN, GREY, GREEN, RED] = ["#ffd700", "#00ffff", "#999999", "#00ff00", "#ff0000"];
const NAME = "Hắc Diệu Thạch Trận";
/** Where the figure begins inside the window. */
const [LEFT, TOP] = [10, 40];
const DOT = 40;
type Part = readonly [words: string, color?: string];

/** Words over a place, line by line in their colours. */
const tip = (...parts: readonly Part[]) => (): HTMLElement => make("div", "obsidian-tip", ...parts.map(([words, color]) => Object.assign(make("p", "", words), { style: color ? `color: ${color}` : "" })));
const gained = (gives: readonly Bonus[]): readonly Part[] => gives.map((one) => [game.wordsFor([one])] as const);

export class ObsidianPanel {
  private box: HTMLElement | undefined;
  private asked: HTMLElement | undefined;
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
    [this.at, this.first] = [0, 0];
    this.box = originalWindow(NAME, SIZE, () => this.close(), this.body);
    this.session.selfChanged.add(this.draw);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    this.session.selfChanged.delete(this.draw);
    this.unask();
    dropWindow(this.box);
    this.box = undefined;
  }
  private turn(step: number): void {
    this.first = Math.max(0, Math.min(game.STAGE - IN_VIEW, this.first + step));
    this.draw();
  }

  private drawAll(data: ObsidianData, now: Obsidian): void {
    const stage = game.stageOf(now.figure);
    const figure = data.figures[this.at]!;
    this.body.replaceChildren(ground("obsidian", [10, 40, 738, 478]), at(make("div", "well"), LEFT, TOP, 525, 350), ...this.figure(data, figure, stage, now), at(make("div", "well"), 535, 45, 200, 460),
      ...game.STONES.map(({ stock, name }, index) => line(`${name}: ${number.format(numberOf(this.session.self, stock))}`, [560, 60 + index * 17, 172, 20], { color: YELLOW })), rule(560, 100, 150),
      line("Thuộc tính tăng", [605, 105, 125, 23], { color: YELLOW, tag: "h3", size: 14 }),
      ...game.STATS.flatMap(([prop, name], index) => [line(name, [560, 135 + index * 18, 100, 20]), line(prop in now.gains ? `+${game.amountOf(prop, now.gains[prop]!)}` : "0", [prop === 59 || prop === 60 || prop > 61 ? 660 : 643, 137 + index * 18, 72, 20], { color: CYAN })]),
      link("Cách Chơi", [650, 475, 75, 20], () => this.tellRules(data), { color: YELLOW, align: "right", bold: false }),
      this.arrow(-1, 10), this.arrow(1, 522), ...Array.from({ length: IN_VIEW }, (_, index) => this.small(this.first + index, 33 + index * 97, stage, now)));
  }
  private arrow(step: number, left: number): HTMLButtonElement {
    const one = Object.assign(make("button", `obsidian-turn${step > 0 ? " next" : ""}`), { type: "button", ariaLabel: step > 0 ? "Hình sau" : "Hình trước" });
    one.addEventListener("click", () => this.turn(step));
    return at(one, left, 435, 15, 41);
  }
  private small(index: number, left: number, stage: 1 | 2, now: Obsidian): HTMLElement {
    const look = game.lookOf(index, now.figure);
    const one = make("button", "obsidian-small", ground(OBSIDIAN_SMALL[index]!, [7, 7, 82, 82]), ground(OBSIDIAN_SIGNS[stage][look], [0, 0, 97, 97]));
    Object.assign(one, { type: "button", ariaPressed: String(index === this.at), ariaLabel: `Hình ${index + 1}, ${{ done: "đã hoàn thành", open: "đang mở", shut: "chưa mở" }[look]}` });
    one.addEventListener("click", () => { this.at = index; this.draw(); });
    return at(one, left, 403, 97, 97);
  }
  /** In the second stage a figure that is still shut keeps the lit look of the first one. */
  private figure(data: ObsidianData, figure: FigureData, stage: 1 | 2, now: Obsidian): readonly HTMLElement[] {
    const look = game.lookOf(this.at, now.figure);
    const lit = game.litIn(this.at, now, figure);
    const isKept = stage === 2 && look === "shut";
    const all = data.figures[this.at + (stage - 1) * game.STAGE]!;
    const strokes = figure.strokes.map(([way, left, top], index) => {
      const row = isKept ? 1 : (stage - 1) * 2 + (game.isLit(figure.lines[index]!, lit) ? 1 : 0);
      const one = at(make("i", "obsidian-line"), LEFT + left, TOP + top, ...game.LINE_CELL);
      one.style.backgroundPosition = `${-way * game.LINE_CELL[0]}px ${-row * game.LINE_CELL[1]}px`;
      return one;
    });
    return [...strokes, ...figure.areas.map((_, index) => this.area(figure, index, stage, game.isLit(figure.areas[index]!.corners, lit), now)), this.sign(data, stage, look),
      ...all.corners.map((_, index) => this.corner(all, index, isKept || lit.has(index + 1), stage === 2 && !isKept, look, now))];
  }
  private area({ areas }: FigureData, index: number, stage: 1 | 2, isLit: boolean, now: Obsidian): HTMLElement {
    const { shape, gives, at: [left, top] } = areas[index]!;
    const one = at(make("i", `obsidian-shape${isLit ? " lit" : ""}`), LEFT + left, TOP + top, ...game.SHAPE_CELL);
    one.style.backgroundPositionY = `${-shape * game.SHAPE_CELL[1]}px`;
    const first: readonly Part[] = [stage === 2 || isLit ? ["GĐ1 đã kích hoạt:", GREEN] : ["GĐ1 chưa kích hoạt:", GREY], ...gained(gives)];
    const second = now.second[`${this.at}/${index}`];
    return hint(one, tip(...first, ...(stage === 2 ? [isLit ? ["GĐ2 đã kích hoạt:", GREEN] as const : ["GĐ2 chưa kích hoạt:", GREY] as const, ...gained(second ?? gives)] : [])));
  }
  private sign({ figures }: ObsidianData, stage: 1 | 2, look: game.Look): HTMLElement {
    const isDone = look === "done";
    const { sign: [left, top], whole } = figures[this.at]!;
    const first: readonly Part[] = [stage === 2 || isDone ? ["GĐ1 kích hoạt toàn bộ nhận:", GREEN] : ["GĐ1 kích hoạt Hắc Diệu Thạch Trận này có thể nhận", RED], ...gained(whole)];
    const second: readonly Part[] = stage === 1 ? [] : [isDone ? ["GĐ2 kích hoạt nhận (gồm GĐ1):", GREEN] : ["GĐ2 kích hoạt nhận (gồm GĐ1):", GREY], ...gained(figures[this.at + game.STAGE]!.whole)];
    return hint(at(make("i", `obsidian-sign${stage === 2 || isDone ? " lit" : ""}`), LEFT + left, TOP + top, 63, 63), tip(...first, ...second));
  }
  private corner({ corners }: FigureData, index: number, isOn: boolean, isSecond: boolean, look: game.Look, now: Obsidian): HTMLElement {
    const [left, top, stones, gold] = corners[index]!;
    const { name } = game.stoneOf(now.figure);
    if (isOn || stones <= 0) return at(make("i", `obsidian-dot lit${isSecond ? " second" : ""}`), LEFT + left - DOT / 2, TOP + top - DOT / 2, DOT, DOT);
    const one = Object.assign(make("button", `obsidian-dot${isSecond ? " second" : ""}`), { type: "button", disabled: this.isBusy, ariaLabel: `Góc ${index + 1}, cần ${stones} ${name}` });
    if (look === "open") one.addEventListener("click", () => this.ask(index + 1, stones, gold, now));
    return at(hint(one, tip(["Chưa Kích Hoạt", GREY], [`Kích Hoạt cần ${stones} ${name}`])), LEFT + left - 10, TOP + top - 10, 20, 20);
  }
  private ask(corner: number, stones: number, gold: number, { figure }: Obsidian): void {
    const { stock, name } = game.stoneOf(figure);
    const { self } = this.session;
    const withGold = numberOf(self, stock) < stones;
    if (withGold && numberOf(self, "gold") < gold) return this.tell(`Không đủ ${name}, cần ${stones}.`);
    const isFirst = game.stageOf(figure) === 1;
    const words = withGold ? (isFirst ? `Không đủ ${name}, xác nhận dùng ${gold} vàng kích hoạt điểm này?` : `${name} không đủ, bạn có muốn dùng ${gold} Vàng để kích hoạt?`) : isFirst ? `Xác nhận dùng ${stones} ${name} kích hoạt góc này?` : `Dùng ${stones} ${name} để kích hoạt?`;
    this.unask();
    this.asked = originalWindow(NAME, ASKED, () => this.unask(), lines(words, [8, 34, 214, 42]), press("Xác nhận", [76, 78, 77, 24], "plain", () => { this.unask(); this.light(corner, withGold); }));
    showWindow(this.ui, this.asked);
  }
  private unask(): void {
    dropWindow(this.asked);
    this.asked = undefined;
  }
  private light(corner: number, withGold: boolean): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.draw();
    const done = game.lightCorner(this.session, corner, withGold).then(() => game.readObsidian(this.session)).then((next) => {
      if (next.figure !== this.now?.figure) this.tell("Đã kích hoạt Hắc Diệu Thạch Trận này");
      this.now = next;
    });
    void attempt(this.session, this.tell, done, "Chưa kích hoạt được góc này.").finally(() => { this.isBusy = false; this.draw(); });
  }
  private tellRules({ rules }: ObsidianData): void {
    showRules(this.ui, rules);
  }
}
