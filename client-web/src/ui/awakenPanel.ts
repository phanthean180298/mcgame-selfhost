/** "Giác ngộ nhân vật" in the places of the original (AwakenPanel): seven senses on a night sky, what they give, the price of the next step, and six talents. */
import "./points.css";
import "./awakenPanel.css";
import * as game from "../game/awaken.ts";
import type { AwakenData, Step, Talent } from "../game/awaken.ts";
import { numberOf } from "../game/hero.ts";
import { learnRates } from "../game/liveRates.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, showRules } from "./ask.ts";
import { autoPress } from "./autoRise.ts";
import { awakenData, number } from "./data.ts";
import { make } from "./dom.ts";
import { box, line, link, press } from "./exact.ts";
import { carried, needSlot } from "./featherPage.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { coloured } from "./colouredWords.ts";
import { flowing } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const NAME = "Giác ngộ nhân vật";
const WIDE = { width: 850, height: 460 };
/** On an upright phone the sky stands above the numbers and the talents. */
const TALL = { width: 450, height: 865 };
/** The sky is cut here on such a phone: circle at the left, numbers at the right. */
const SPLIT = 440;
const [SKY_WIDTH, SKY_HEIGHT] = [650, 400] as const;
const MEDALS = [[197, 18], [319, 78], [350, 207], [264, 316], [131, 316], [43, 207], [74, 78]] as const;
const [YELLOW, CYAN, RED] = ["#ffff00", "#00ffff", "#ff0000"] as const;
const MOST = 100;
const picture = (path: string): HTMLImageElement => Object.assign(make("img"), { src: `/art/${path}`, alt: "" });

export class AwakenPanel {
  private box: HTMLElement | undefined;
  private data: AwakenData | undefined;
  private buys = false;
  private isBusy = false;
  private seen = "";
  private readonly sky = make("div", "awaken-sky first");
  private readonly numbers = make("div", "awaken-sky last");
  private readonly talents = make("div", "well");
  private readonly draw = (): void => this.redraw();
  /** Life and mana change all the time, so only what stands here counts. */
  private readonly drawSelf = (): void => {
    const { level, money, awakenLevel, awakenPoint, awakenPointUsed, awakenPointDict, awakenAdd } = this.session.self;
    const now = JSON.stringify([level, money, awakenLevel, awakenPoint, awakenPointUsed, awakenPointDict, awakenAdd]);
    if (now === this.seen) return;
    this.seen = now;
    this.redraw();
  };
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), "Chưa mở được bảng Giác Ngộ.");
  }
  private close(): void {
    this.session.selfChanged.delete(this.drawSelf);
    this.session.thingsChanged.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private async open(): Promise<void> {
    this.data = await awakenData();
    if (this.box) return;
    const isTall = innerWidth < innerHeight && innerWidth < WIDE.width;
    const ground = `url("/art/${this.data.ground}")`;
    for (const part of [this.sky, this.numbers]) part.style.backgroundImage = ground;
    const right = SKY_WIDTH - SPLIT;
    const parts = isTall
      ? [at(this.sky, 5, 40, SPLIT, SKY_HEIGHT), at(this.numbers, 25, 450, right, SKY_HEIGHT), at(this.talents, 250, 450, 170, SKY_HEIGHT)]
      : [at(this.sky, 15, 40, SPLIT, SKY_HEIGHT), at(this.numbers, 15 + SPLIT, 40, right, SKY_HEIGHT), at(this.talents, 670, 40, 170, SKY_HEIGHT)];
    this.box = originalWindow(NAME, isTall ? TALL : WIDE, () => this.close(), ...parts);
    this.box.classList.add("awaken");
    this.box.classList.toggle("upright", isTall);
    this.session.selfChanged.add(this.drawSelf);
    this.session.thingsChanged.add(this.draw);
    this.redraw();
    void learnRates(this.session, this.draw);
    showWindow(this.ui, this.box);
  }

  private redraw(): void {
    const { data, session: { self } } = this;
    if (!data) return;
    const level = game.levelOf(self);
    this.sky.replaceChildren(...this.senses(level, data));
    this.numbers.replaceChildren(...this.sums(level, data), ...this.next(level, data));
    this.talents.replaceChildren(...this.side(data));
  }
  private senses(level: number, data: AwakenData): readonly HTMLElement[] {
    const [sense, step] = game.figureOf(level);
    const medals = game.SENSES.map((name, index) => {
      const [left, top] = MEDALS[index]!;
      const medal = at(picture(data.medals[index]![level >= (index + 1) * game.NODE ? 0 : 1]), left, top);
      return hint(medal, () => make("div", "awaken-tip", make("h4", "", name), make("p", "", `Sau khi giác ngộ sẽ nhận ${game.pointsOf(index + 1, data)} điểm`)));
    });
    return [at(picture(`awaken/${sense}-${step}.svg`), 115, 64, 217, 277), ...medals, link("Cách chơi", [380, 370, 58, 18], () => showRules(this.ui, data.rules), { bold: false })];
  }
  private sums(level: number, data: AwakenData): readonly HTMLElement[] {
    const { plain, parts } = game.sumOf(level, data);
    const words = (all: typeof plain, left: number, top: number): HTMLElement => at(make("p", "awaken-props", all.map(game.gainWords).join("\n")), left, top);
    const [x, y] = [455 - SPLIT, 5];
    return [at(make("div", "well"), x, y, 190, 140), line("Tổng quan thuộc tính", [x, y + 8, 190, 18], { align: "center", color: YELLOW }),
      words(plain.filter((_, index) => index % 2 === 0), x + 10, y + 28), words(plain.filter((_, index) => index % 2 === 1), x + 98, y + 28), words(parts, x + 10, y + 100)];
  }
  private next(level: number, data: AwakenData): readonly HTMLElement[] {
    const { self } = this.session;
    const step: Step | undefined = data.steps[level];
    const [x, y] = [455 - SPLIT, 150];
    const needs: readonly (readonly [words: string, value: number | undefined, isMet: boolean])[] = [
      ["Cần đạt cấp: ", step?.level, !step || numberOf(self, "level") >= step.level],
      ["Hỗn Độn Ma Tinh cần: ", step?.items, !step || carried(this.session, game.STONE) >= step.items],
      ["Bạc cần: ", step?.money, !step || numberOf(self, "money") >= step.money],
    ];
    const chance = `Tỉ lệ thành công: ${step ? `${Math.min(MOST, game.chanceOf(level, step))}%` : "-"}`;
    const more = step && numberOf(self, "awakenAdd") > 0 ? ` +${numberOf(self, "awakenAdd")}%` : "";
    const rate = line(chance + more, [x + 23, y + 158, 164, 18], { color: CYAN });
    rate.replaceChildren(chance, make("b", "awaken-add", more));
    const go = press("Giác ngộ", [x + 70, y + 210, 50, 23], "plain", () => this.awake());
    go.disabled = this.isBusy || !step;
    const auto = autoPress([x + 124, y + 210, 60, 23], go.disabled, () => ({ session: this.session, tell: this.tell, over: this.numbers, name: NAME, rise: { kind: "awaken", target: 0 }, changed: (news) => game.learnStep(this.session, news) }));
    return [at(make("div", "well"), x, y, 190, 245), line(step ? `${step.name} kích hoạt thuộc tính` : "7 giác quan đều đã giác ngộ", [x, y + 10, 190, 18], { align: "center", color: YELLOW }),
      ...(step?.gives ?? []).map((gain, index) => line(game.gainWords(gain), [x, y + 30 + 16 * index, 190, 18], { align: "center" })), needSlot(this.session, game.STONE, x + 78, y + 70),
      ...needs.map(([words, value, isMet], index) => {
        const one = line(words, [x + 23, y + 110 + 16 * index, 162, 18], { color: CYAN });
        const amount = make("span", "", String(value ?? "-"));
        if (!isMet) amount.style.color = RED;
        one.append(amount);
        return one;
      }), rate,
      box("Hỗn Độn Ma Tinh không đủ sẽ tự mua", [x + 3, y + 187, 184, 18], this.buys, () => { this.buys = !this.buys; this.redraw(); }), go, auto];
  }

  private side(data: AwakenData): readonly HTMLElement[] {
    const { self } = this.session;
    const rows = game.talentsOf(numberOf(self, "classId"), data).flatMap((talent, index) => {
      const top = 70 + 51 * index;
      if (!talent) return [at(slot(undefined), 68, top, 34, 34)];
      const level = game.talentLevel(self, talent);
      const place = at(slot({ name: talent.name, picture: `/art/${talent.icon}`, quality: "common", count: 1 }), 68, top, 34, 34);
      place.append(make("b", "awaken-level", String(level)));
      const step = (kind: string, name: string, left: number, why: (self: Session["self"], talent: Talent) => string, go: (session: Session, talent: Talent) => Promise<void>): HTMLElement => {
        const one = at(make("button", kind), left, top + 8, 18, 17);
        Object.assign(one, { type: "button", ariaLabel: `${name} ${talent.name}` });
        one.addEventListener("click", () => { const no = why(this.session.self, talent); if (no) this.tell(no); else this.act(() => go(this.session, talent)); });
        return one;
      };
      return [step("plus less", "Bớt điểm", 48, game.whyNotLower, game.lower), hint(place, () => this.talentTip(talent, level)), step("plus", "Thêm điểm", 104, game.whyNotRaise, game.raise)];
    });
    return [line(`Số điểm chưa phân phối: ${numberOf(self, "awakenPoint")}`, [10, 10, 155, 18], { color: YELLOW }), line(`Số điểm đã phân phối: ${numberOf(self, "awakenPointUsed")}`, [10, 30, 155, 18], { color: YELLOW }), ...rows];
  }
  private talentTip(talent: Talent, level: number): HTMLElement {
    const now = flowing(talent.words[Math.max(0, level - 1)] ?? "");
    const next = level > 0 && level < talent.most ? talent.words[level] : undefined;
    const cost = make("p", "unmet", `Cần ${talent.cost} điểm chưa phân phối`);
    const needs = level === 0 && talent.need > 0 ? [make("p", "unmet", `Cần ${talent.need} điểm đã phân phối`)] : [];
    return make("div", "awaken-tip", make("h4", "", talent.name), make("p", "", `Cấp độ ${level}/${talent.most}`), make("p", "", ...coloured(now)), ...(next ? [make("p", "", "Cấp kế:\n", ...coloured(flowing(next)))] : []), ...needs, ...(level < talent.most ? [cost] : []));
  }

  private awake(): void {
    this.act(async () => {
      const gold = await game.awake(this.session, this.buys);
      if (gold === undefined) return;
      askBox(this.ui, NAME, `Giác ngộ lần này cần ${number.format(gold)} vàng, xác nhận thực hiện?`, () => this.act(async () => { await game.awakeBought(this.session); }));
    });
  }
  private act(ask: () => Promise<void>): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.redraw();
    void attempt(this.session, this.tell, ask(), "Chưa giác ngộ được.").finally(() => { this.isBusy = false; this.redraw(); });
  }
}
