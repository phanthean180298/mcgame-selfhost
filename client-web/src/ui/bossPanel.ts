/** The handbook of monsters in the places of the original: eight bosses on their stones, the groups on the paper at the right. */
import "./bossPanel.css";
import { bossesIn, chanceOf, GROUPS, readHandbook, waitWords, type Boss, type Handbook } from "../game/bosses.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, choiceInput } from "./ask.ts";
import { bosses } from "./data.ts";
import { make } from "./dom.ts";
import { button } from "./frame.ts";
import { Figure } from "./figure.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { isUpright } from "./tables.ts";

const WIDE = { width: 660, height: 500, across: 4, count: 8 };
const TALL = { width: 350, height: 640, across: 2, count: 6 };
/** The windows of the picture stand this far apart. */
const [STEP_X, STEP_Y, TALL_STEP_X, TALL_STEP_Y] = [125, 175, 160, 176];
const REDRAW = 1000;

export class BossPanel {
  private box: HTMLElement | undefined;
  private all: readonly Boss[] = [];
  private book: Handbook = { left: 0, fought: {}, foughtAt: {}, now: 0 };
  private readAt = 0;
  private group = 0;
  private page = 0;
  private shape = WIDE;
  private clock = 0;
  private isBusy = false;
  private isOpening = false;
  private readonly figures = new Map<number, Figure>();
  private readonly cells = make("ul", "boss-cells");
  private readonly left = make("p", "boss-left");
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
      : [at(back, 11, 37, 637, 442), at(this.left, 20, 73), at(this.cells, 15, 93), at(this.turner.view, 200, 448), at(this.groups(), 522, 108, 122)];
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
  private groups(): HTMLElement {
    return Object.assign(make("fieldset", "boss-groups", ...GROUPS.map((name, index) => {
      const dot = Object.assign(make("input"), { type: "radio", name: "boss-group", checked: index === this.group });
      dot.addEventListener("change", () => this.pick(index));
      return make("label", "", dot, name);
    })), { ariaLabel: "Tổng quan" });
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
    this.left.replaceChildren("Số lần còn lại: ", make("b", "", String(this.book.left)));
    const cells = here.map((boss, index) => ({ boss, x: (index % across) * stepX, y: Math.floor(index / across) * stepY })).map(({ boss, x, y }) => {
      const { view, show } = this.cell(boss);
      return { view: at(view, x, y), show };
    });
    this.chances = cells.map(({ show }) => show);
    this.cells.replaceChildren(...(cells.length > 0 ? cells.map(({ view }) => view) : [make("li", "boss-none", "Không có ma thú nào ở nhóm này.")]));
    this.turner.show(this.page, Math.max(1, Math.ceil(found.length / count)));
  }
  private figureOf({ id, look, hue }: Boss): HTMLElement {
    const figure = this.figures.get(id) ?? new Figure(112, 122);
    this.figures.set(id, figure);
    figure.show(look, hue);
    return figure.view;
  }
  private cell(boss: Boss): { readonly view: HTMLLIElement; readonly show: () => void } {
    const fight = button("", "main", () => askBox(this.ui, "Sổ Tay Ma Thú", `Xác nhận khiêu chiến ${boss.name}?`, "Khiêu chiến", () => void this.fight(boss)));
    const show = (): void => {
      const { isOpen, times, wait } = chanceOf(boss, this.book, Date.now() - this.readAt);
      fight.disabled = !isOpen;
      fight.textContent = wait > 0 ? `Còn ${waitWords(wait)}` : boss.rest > 0 ? "Khiêu chiến" : `Khiêu chiến (${times})`;
    };
    show();
    const quick = button("Nhanh", "plain", () => this.tell("Chiến đấu nhanh chưa có trong bản mới."));
    quick.title = "Chiến đấu nhanh bằng vé: chưa có trong bản mới";
    const stage = hint(make("div", "boss-stage", this.figureOf(boss), make("h3", "", boss.name)), boss.award);
    return { view: make("li", "boss-cell", stage, make("div", "boss-deeds", fight, quick)), show };
  }
  private async fight(boss: Boss): Promise<void> {
    if (this.isBusy) return;
    this.isBusy = true;
    await attempt(this.session, this.tell, this.session.ask("bossDailyBattle", boss.id).then(() => this.close()), "Chưa khiêu chiến được ma thú này.");
    this.isBusy = false;
  }
}
