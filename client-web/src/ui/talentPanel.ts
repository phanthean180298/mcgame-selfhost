/** "Thiên Phú Pet" in the places of the original (tools/original/look.mjs PetTalentPanel): a board for every colour, with nine places to raise and two for stones. The talent bag is a window of its own. */
import "./talentPanel.css";
import type { Value } from "../net/channel.ts";
import { numberOf } from "../game/hero.ts";
import * as rules from "../game/petTalents.ts";
import type { TalentData, Talents } from "../game/petTalents.ts";
import type { Session } from "../game/session.ts";
import { askBox, askChoice, attempt, showRules } from "./ask.ts";
import { openRise } from "./autoRise.ts";
import { number, petTalents } from "./data.ts";
import { make } from "./dom.ts";
import { button, panel } from "./frame.ts";
import { box as tickBox, line } from "./exact.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { isUpright } from "./tables.ts";
import { TalentBag } from "./talentBag.ts";
import { stoneSlot, talentItem } from "./talentParts.ts";

/** Where the places stand, and how far the arrow and the level stand from them. */
const PLACES: readonly (readonly [x: number, y: number])[] = [[82, 166], [73, 304], [169, 95], [167, 238], [340, 165], [335, 303], [428, 95], [430, 238], [488, 166], [230, 165], [488, 304]];
const [BESIDE, UP, LEVEL] = [35, 3, 17];
const [YELLOW, CYAN] = ["#fffa7a", "#1deefb"];
const FAILED = "Chưa làm được. Hãy thử lại.";

export class TalentPanel {
  private box: HTMLElement | undefined;
  private data: TalentData | undefined;
  private all: Talents = { steps: new Map(), set: new Map(), bag: new Map() };
  private empty: ReadonlyMap<number, number> = new Map();
  private page = 1;
  private paysGold = false;
  private isBusy = false;
  private readonly board = make("div", "talent-board");
  private readonly bag: TalentBag;
  private readonly draw = (): void => this.redraw();

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.bag = new TalentBag(session, ui, tell, (bag) => this.learn({ ...this.all, bag }));
    session.listen("onFillOrTakeTalentStone", (news) => this.learn(rules.withSet(this.all, news)));
    session.listen("onMoveStoneBagToBag", (news) => { const change = rules.changeOf(news); if (change) this.learn({ ...this.all, bag: rules.withChange(this.all.bag, change) }); });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), "Chưa mở được bảng thiên phú.");
  }
  private async open(): Promise<void> {
    const [data, answer] = await Promise.all([petTalents(), this.session.ask("initTalentPanelData")]);
    if (this.box) return;
    [this.data, this.all, this.empty] = [data, rules.talentsOf(answer), rules.emptySteps(data)];
    this.box = originalWindow("Thiên Phú Pet", { width: 600, height: 390 }, () => this.close(), this.board);
    this.box.classList.add("talents");
    this.session.selfChanged.add(this.draw);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    this.bag.close();
    dropWindow(this.box);
    this.box = undefined;
    this.session.selfChanged.delete(this.draw);
  }
  private learn(all: Talents): void {
    this.all = all;
    this.draw();
    this.bag.show(all);
  }
  /** A refusal comes without an answer, and the server tells the reason itself. */
  private run(call: string, args: readonly Value[], done: (answer: ReturnType<typeof Object>) => void = () => undefined): void {
    if (this.isBusy) return;
    this.isBusy = true;
    void attempt(this.session, this.tell, this.session.ask(call, ...args).then(done), FAILED).finally(() => { this.isBusy = false; });
  }

  private raise(place: number, id: number): void {
    const next = rules.nextOf(this.data!, id);
    if (!next) return;
    const gate = rules.gateOf(this.data!, this.all, place);
    if (gate && gate.has < gate.need) return this.tell(place % 2 === 0 ? "Tổng cấp độ chưa đạt 20, không thể thăng cấp Ô Thiên Phú" : "Tổng cấp độ chưa đạt 35 (không bao gồm Ô Thiên Phú có thể khảm), không thể thăng cấp Ô Thiên Phú này");
    const [heroLevel, points] = [next[6], next[8]];
    if (numberOf(this.session.self, "level") < heroLevel) return this.tell(`Cần nhân vật cấp ${heroLevel}.`);
    const { paysGold } = this;
    if (!paysGold && numberOf(this.session.self, "pvePoint") < points) return this.tell("Điểm Anh Linh cần thăng cấp không đủ");
    const words = paysGold ? `Xác nhận dùng ${number.format(rules.goldFor(points))} vàng thăng cấp Ô Thiên Phú?` : `Xác nhận dùng ${number.format(points)} Điểm Anh Linh thăng cấp Ô Thiên Phú?`;
    const go = (): void => this.run("upTalentSlotLv", [place, paysGold], (answer) => this.learnSteps(answer));
    if (!paysGold) return askBox(this.ui, next[0], words, go);
    askChoice(this.ui, next[0], words, [["Có", go], ["Tự động", () => openRise({ session: this.session, tell: this.tell, over: this.board, name: next[0], rise: { kind: "talent", target: place }, changed: (news) => this.learnSteps(news) })]]);
  }
  private learnSteps(answer: object): void {
    const steps = Object.entries(answer as Readonly<Record<string, unknown>>).map(([key, value]) => [Number(key), Number(value)] as const).filter(([key, value]) => key > 0 && value > 0);
    if (steps.length > 0) this.learn({ ...this.all, steps: new Map([...this.all.steps, ...steps]) });
  }
  /** Stones are dragged from the talent bag, as in the original. On an upright phone a press shows those that fit. */
  private pressSocket(place: number): void {
    const inside = this.all.set.get(place);
    if (inside) return askBox(this.ui, "Gỡ Thiên Phú Thạch", `Gỡ ${this.data!.rows[inside]?.[0] ?? "đá"} về túi thiên phú?`, () => this.run("takeOffTalentStone", [place, 0, inside]));
    if (!this.all.steps.has(place)) return this.tell("Ô Thiên Phú chưa kích hoạt, không thể khảm nạm");
    const fitting = [...this.all.bag].filter(([, { kind }]) => rules.fits(this.data!, this.all, place, kind));
    if (fitting.length === 0) return this.tell("Trong túi thiên phú chưa có đá hợp với ô này.");
    if (!isUpright()) {
      if (!this.bag.isOpen) this.bag.toggle(this.data!, this.all);
      return this.tell("Kéo Thiên Phú Thạch từ túi thiên phú vào ô này.");
    }
    this.ui.querySelector(":scope > .question")?.remove();
    const away = (): void => box.remove();
    const stones = fitting.map(([from, { kind, count }]) => stoneSlot(this.data!, this.session, kind, count, () => { away(); this.setStone(from, place); }));
    const box = panel("Chọn Thiên Phú Thạch", away, make("div", "talent-choice scroll", ...stones), make("div", "row", button("Thôi", "plain", away)));
    box.classList.add("question");
    this.ui.append(box);
    stones[0]!.focus();
  }
  private setStone(from: number, place: number): void {
    const stones = this.all.bag.get(from);
    if (!stones) return;
    if (this.all.set.has(place)) return this.tell("Ô Thiên Phú đã có Thiên Phú Thạch, vui lòng gỡ ra trước");
    if (!this.all.steps.has(place)) return this.tell("Ô Thiên Phú chưa kích hoạt, không thể khảm nạm");
    if (!rules.fits(this.data!, this.all, place, stones.kind)) return this.tell("Không thể dùng Thiên Phú Thạch có cấp độ hoặc phẩm chất cao hơn Ô Thiên Phú");
    this.run("fillTalentStone", [from, place, stones.kind]);
  }

  private place(index: number): readonly HTMLElement[] {
    const [x, y] = PLACES[index - 1]!;
    const place = rules.placeOf(this.page, index);
    const step = this.all.steps.get(place) ?? this.empty.get(place) ?? 0;
    const level = this.data!.rows[step]?.[2] ?? 0;
    const inside = this.all.set.get(place);
    const isSocket = rules.isSocket(place);
    const main = stoneSlot(this.data!, this.session, inside ?? step, 1, isSocket ? () => this.pressSocket(place) : () => this.raise(place, step));
    if (level === 0) main.classList.add("unwanted");
    if (isSocket) {
      main.addEventListener("dragover", (event) => event.preventDefault());
      main.addEventListener("drop", (event) => { event.preventDefault(); this.setStone(Number(event.dataTransfer?.getData("text/plain")), place); });
    }
    const plus = this.picture("talent-up", `Thăng cấp ${talentItem(this.data!, this.session, step)?.name ?? "ô"}`, () => this.raise(place, step));
    plus.hidden = level >= rules.MOST_LEVEL;
    const mark = Object.assign(make("img"), { src: `/art/power/talent-level-${level}.png`, alt: `Cấp ${level}` });
    return [at(main, x, y, 35, 35), at(plus, x + BESIDE, y + UP, 14, 14), at(mark, x + BESIDE, y + LEVEL, 18, 18)];
  }
  private picture(name: string, words: string, press: () => void): HTMLButtonElement {
    const element = make("button", name);
    Object.assign(element, { type: "button", ariaLabel: words });
    element.addEventListener("click", press);
    return element;
  }
  private turn(step: 1 | -1): HTMLButtonElement {
    const element = this.picture(step > 0 ? "talent-next" : "talent-back", step > 0 ? "Trang sau" : "Trang trước", () => { this.page += step; this.draw(); });
    element.hidden = this.page + step < 1 || this.page + step > rules.PAGES;
    return at(element, step > 0 ? 542 : 5, 190, 53, 45);
  }
  private link(words: string, left: number, top: number, press: () => void): HTMLButtonElement {
    const element = make("button", "talent-link", words);
    element.type = "button";
    element.addEventListener("click", press);
    return at(element, left, top);
  }
  private redraw(): void {
    if (!this.box || !this.data) return;
    const energy = rules.energyOf(this.data, this.all);
    const [about, share] = ["Khi tổng năng lượng Thiên Phú Thạch khảm vào đạt đến lượng nhất định thì sẽ tăng tất cả thuộc tính", "Năng Lượng Thiên Phú đạt 100, 200, 400, 700, 850 thì sẽ tăng tương ứng 2%, 4%, 6%, 8%, 10% thuộc tính"];
    const ground = Object.assign(make("img", "talent-ground"), { src: `/art/power/talents-${this.page}.png`, alt: "" });
    const gold = tickBox("Dùng vàng trực tiếp thăng cấp", [184, 357, 228, 22], this.paysGold, () => { this.paysGold = !this.paysGold; this.draw(); });
    gold.style.color = CYAN;
    this.board.replaceChildren(at(ground, 4, 33, 596, 352),
      hint(line("NLượng TPhú:", [20, 40, 88, 20], { color: YELLOW }), about), hint(line(`${energy}/${rules.FULL_ENERGY}`, [104, 40, 60, 20]), about),
      hint(line("Tăng:", [20, 62, 84, 20], { color: YELLOW }), share), hint(line(`${rules.shareOf(energy)}%`, [104, 62, 40, 20]), share),
      this.link("Tổng quan", 16, 84, () => this.overview()), this.link("Thao tác", 16, 110, () => this.bag.toggle(this.data!, this.all)), this.link("Hướng dẫn", 502, 356, () => this.guide()),
      line("Anh Linh:", [20, 357, 60, 20], { color: YELLOW }), line(number.format(numberOf(this.session.self, "pvePoint")), [76, 357, 104, 20]), gold,
      ...PLACES.flatMap((_, index) => this.place(index + 1)), this.turn(-1), this.turn(1));
  }
  /** What all talents and stones give together, with the share of the energy. */
  private overview(): void {
    const sums = rules.sumOf(this.data!, this.all);
    this.words(sums.length > 0 ? sums : ["Chưa kích hoạt ô thiên phú nào."]);
  }
  private guide(): void { this.words(this.data!.guides[0].split("\n")); }
  private words(all: readonly string[]): void { showRules(this.ui, all.join("\n")); }
}
