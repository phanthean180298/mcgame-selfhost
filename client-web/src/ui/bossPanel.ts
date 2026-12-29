/** The handbook of monsters in the places of the original: eight bosses on their stones, the groups on the paper at the right. */
import "./bossPanel.css";
import { bossesIn, chanceOf, GROUPS, readHandbook, waitWords, type Boss, type Handbook } from "../game/bosses.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, choiceInput } from "./ask.ts";
import { bosses } from "./data.ts";
import { make } from "./dom.ts";
import { box, fill, line, press } from "./exact.ts";
import { Figure } from "./figure.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { isUpright } from "./tables.ts";

const WIDE = { width: 660, height: 500, across: 4, count: 8 };
const TALL = { width: 350, height: 640, across: 2, count: 6 };
/** The stones of the picture stand this far apart. */
const [STEP_X, STEP_Y, TALL_STEP_X, TALL_STEP_Y] = [125, 180, 160, 176];
const [YELLOW, GREY, CHOSEN] = ["#ff0", "#888", "#1deefb"];
const BUTTON = 60;
const REDRAW = 1000;

export class BossPanel {
  private box: HTMLElement | undefined;
  private all: readonly Boss[] = [];
  private book: Handbook = { left: 0, fought: {}, foughtAt: {}, now: 0, quick: new Set() };
  private readAt = 0;
  private group = 0;
  private page = 0;
  private shape = WIDE;
  private clock = 0;
  private isBusy = false;
  private isOpening = false;
  private readonly figures = new Map<number, Figure>();
  private readonly cells = make("ul", "boss-cells");
  private readonly left = make("div", "boss-left");
  private readonly choices = make("div", "boss-groups");
  private readonly turner = pager((step) => { this.page += step; this.draw(); });
  private chances: readonly (() => void)[] = [];

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    if (this.isOpening) return;
    this.isOpening = true;
    void attempt(this.session, this.tell, this.open(), "Chưa mở được Sổ Tay Ma Thú.").then(() => { this.isOpening = false; });
  }
  private async open(): Promise<void> {
    [this.all, this.book] = await Promise.all([bosses(), readHandbook(this.session)]);
    this.readAt = Date.now();
    [this.group, this.page] = [0, 0];
    this.shape = isUpright() ? TALL : WIDE;
    const back = make("div", "boss-back");
    const parts = this.shape === TALL
      ? [at(this.choice(), 12, 40, 176, 28), at(this.left, 196, 45, 142), at(this.cells, 15, 74), at(this.turner.view, 100, 607)]
      : [at(back, 11, 37, 637, 442), at(this.left, 13, 74, 178, 22), at(this.cells, 15, 77, 500, 400), at(this.turner.view, 210, 446, 150, 25), at(this.choices, 510, 66, 135, 435)];
    this.box = originalWindow("Sổ Tay Ma Thú", this.shape, () => this.close(), ...parts);
    this.box.classList.add("bosses");
    this.draw();
    showWindow(this.ui, this.box);
    this.clock = window.setInterval(() => this.chances.forEach((show) => show()), REDRAW);
  }
  private close(): void {
    clearInterval(this.clock);
    dropWindow(this.box);
    this.box = undefined;
    this.figures.clear();
  }

  private pick(group: number): void { [this.group, this.page] = [group, 0]; this.draw(); }
  private drawGroups(): void {
    this.choices.replaceChildren(...GROUPS.map((name, index) => {
      const dot = box(name, [12, 48 + index * 30, 121, 22], index === this.group, () => this.pick(index));
      if (index === this.group) dot.style.color = CHOSEN;
      return dot;
    }));
  }
  private choice(): HTMLElement {
    const list = choiceInput("Tổng quan", GROUPS.map((name, index) => [String(index), name] as const));
    list.addEventListener("change", () => this.pick(Number(list.value)));
    return list;
  }

  private draw(): void {
    const { across, count } = this.shape;
    const found = bossesIn(this.all, this.group, numberOf(this.session.self, "level"));
    const here = found.slice(this.page * count, (this.page + 1) * count);
    const [stepX, stepY] = this.shape === TALL ? [TALL_STEP_X, TALL_STEP_Y] : [STEP_X, STEP_Y];
    this.left.replaceChildren(line(String(this.book.left), [158, 2, 20, 20]));
    this.left.ariaLabel = `Số lần khiêu chiến BOSS hôm nay: ${this.book.left}`;
    this.drawGroups();
    const cells = here.map((boss, index) => ({ boss, x: (index % across) * stepX, y: Math.floor(index / across) * stepY })).map(({ boss, x, y }) => {
      const { view, show } = this.cell(boss);
      return { view: at(view, x, y), show };
    });
    this.chances = cells.map(({ show }) => show);
    this.cells.replaceChildren(...(cells.length > 0 ? cells.map(({ view }) => view) : [make("li", "boss-none", "Không có ma thú nào ở nhóm này.")]));
    this.turner.show(this.page, Math.max(1, Math.ceil(found.length / count)));
  }
  private figureOf({ id, look, hue }: Boss): HTMLElement {
    const figure = this.figures.get(id) ?? new Figure(125, 151, 1);
    this.figures.set(id, figure);
    figure.show(look, hue);
    return figure.view;
  }
  private cell(boss: Boss): { readonly view: HTMLLIElement; readonly show: () => void } {
    const ask = (words: string, call: string, failed: string): void => askBox(this.ui, "Sổ Tay Ma Thú", words, () => void this.call(call, boss, failed));
    const fight = press("", [-3, 159, 58, 26], "stone", () => ask("Xác nhận khiêu chiến?", "bossDailyBattle", "Chưa khiêu chiến được ma thú này."));
    const show = (): void => {
      const { isOpen, times, wait } = chanceOf(boss, this.book, Date.now() - this.readAt);
      fight.disabled = !isOpen;
      fight.style.color = isOpen ? YELLOW : GREY;
      fill(fight, `Khiêu Chiến(${wait > 0 ? waitWords(wait) : boss.rest > 0 ? "0s" : times})`, BUTTON);
    };
    show();
    const isQuick = this.book.quick.has(boss.id);
    const quick = press(isQuick ? "Chiến đấu nhanh" : "Chưa khiêu chiến", [60, 159, 58, 26], "stone", () => ask("Có dùng 1 Vé chiến đấu nhanh Sổ Tay Ma Thú để nhận thưởng?", "bossDailyFinishByCard", "Chiến đấu nhanh hiện chưa mở."), 10);
    hint(fight, boss.award);
    quick.disabled = !isQuick;
    quick.style.color = YELLOW;
    quick.title = isQuick ? "Tiêu hao 1 vé chiến đấu nhanh để nhận thưởng" : "Cần đánh thắng một lần mới dùng được chức năng chiến đấu nhanh";
    const stage = hint(make("div", "boss-stage", this.figureOf(boss), line(boss.name, [3, 146, 120, 16], { align: "center", tag: "h3" })), boss.award);
    return { view: make("li", "boss-cell", stage, fight, quick), show };
  }
  private async call(name: string, { id }: Boss, failed: string): Promise<void> {
    if (this.isBusy) return;
    this.isBusy = true;
    await attempt(this.session, this.tell, this.session.askQuiet(name, id).then(() => this.close()), failed);
    this.isBusy = false;
  }
}
