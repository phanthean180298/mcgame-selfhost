/** "Ấn Thạch DURRAS" with the parchment of the original (StoneSealPanel): the parts of a body to press at the left, the ten gems of one piece, the stones below them and what both add. Stones are dragged from the bag as in the original, or set through the small box of sealGems.ts. */
import "./sealPanel.css";
import { dict } from "../game/battle.ts";
import { numberOf } from "../game/hero.ts";
import type { Owned } from "../game/items.ts";
import { freeIn, HOLES, isWeak, NO_SEAL, openCost, openIn, raiseCost, sealsOf, togetherOf, TOP_LEVEL, type Gem, type Seal, type SealData } from "../game/seals.ts";
import type { Session } from "../game/session.ts";
import { bagOf, DIAMOND, isGem, type Craft } from "../game/workshop.ts";
import type { Value } from "../net/channel.ts";
import { askBox, attempt, showBox, showRules } from "./ask.ts";
import { dragged, takesDrops } from "./carry.ts";
import { autoPress } from "./autoRise.ts";
import { craftData, number, sealData, thingFacts, tipNames } from "./data.ts";
import { make } from "./dom.ts";
import { line, link, press } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { slot } from "./frame.ts";
import { SealGems, type GemTaker } from "./sealGems.ts";
import { hint } from "./hover.ts";
import { explain, see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const NAME = "Ấn Thạch DURRAS";
const [WIDE, TALL, PLACE, FIRST_COLUMN, COLUMN] = [782, 530, 34, 267, 48];
/** A stone that is dragged out of a hole tells its hole with a number that no place of the bag has. */
const HOLE_PLACE = 100_000;
const [YELLOW, CYAN, RED, GREEN, HEAD] = ["#ffff7d", "#00ffff", "#ff0000", "#00ff00", "#fff200"];
const PARTS = ["Mũ", "Đai", "Vũ khí", "Áo", "Quần", "Trang sức 1", "Trợ thủ", "Dây chuyền", "Nhẫn", "Hộ vai", "Trang sức 2", "Giày"];
/** Where the picture of each part lies on the body: left, top, width, height. */
const BODY = [[56, 87, 70, 54], [70, 164, 40, 26], [26, 169, 46, 79], [53, 138, 69, 42], [68, 184, 45, 34], [27, 79, 19, 29], [113, 152, 41, 55], [58, 43, 22, 29], [101, 49, 20, 24], [61, 137, 59, 16], [134, 79, 19, 29], [60, 212, 61, 43]] as const;
/** The corner of the parchment in the window, and the picture that says "nothing". */
const [LEFT, TOP, NO_ICON, ICONS_IN_ROW] = [15, 39, 69, 10];
/** No part of the body is chosen when the window opens. */
const NONE = 0;
const FAILED = "Chưa làm được. Hãy thử lại.";
const FULL = "Các lỗ phong ấn đã mở đều có bảo thạch.";
interface Stone extends Gem { readonly seen: Seen }

export class SealPanel {
  private box: HTMLElement | undefined;
  private data: SealData | undefined;
  private craft: Craft | undefined;
  private gemNames: Readonly<Record<number, string>> = {};
  private seals: ReadonlyMap<number, Seal> = new Map();
  private piece = NONE;
  private hole = 0;
  private turn = 0;
  private isBusy = false;
  private gems: readonly (Stone | undefined)[] = [];
  private stones: readonly (Stone | undefined)[] = [];
  private readonly body = make("div");
  private readonly words = make("div");
  private readonly small: SealGems;
  private readonly renew = (): void => { void this.load().catch((error: unknown) => console.warn("The seals could not be drawn.", error)); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.small = new SealGems(() => this.box, tell);
    session.listen("stoneSealOnEquipChange", () => { if (this.box) this.renew(); });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    const [data, craft, names, answer] = await Promise.all([sealData(), craftData(), tipNames(), this.session.ask("stoneSealGetData")]);
    if (this.box) return;
    [this.data, this.craft, this.gemNames, this.seals, this.piece, this.hole] = [data, craft, names.gems, sealsOf(answer.data), NONE, 0];
    this.box = originalWindow(NAME, { width: WIDE, height: TALL }, () => this.close(), at(make("div", "seal-map"), LEFT, TOP, 752, 469), this.body, this.words, link("Cách chơi", [654, 341, 78, 17], () => showRules(this.ui, this.word(30))));
    this.box.classList.add("seals");
    this.session.thingsChanged.add(this.renew);
    this.renew();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    this.session.thingsChanged.delete(this.renew);
    dropWindow(this.box);
    this.box = undefined;
  }
  private get seal(): Seal { return this.seals.get(this.piece) ?? NO_SEAL; }
  private worn(place: number): Owned | undefined { return [...this.session.things.values()].find((one) => one.equipment && one.place === place); }
  private word(index: number, num?: number): string { return (this.data!.words[index] ?? "").replace("{num}", num === undefined ? "" : number.format(num)); }
  private async stone(id: number | undefined): Promise<Stone | undefined> {
    if (!id || id < 1) return undefined;
    const [seen, facts] = await Promise.all([see(sampleOf({ equipment: false, template: id, count: 1, bound: false })), thingFacts(false, id)]);
    return { seen, prop: facts?.gem?.[0] ?? 0, amount: facts?.gem?.[1] ?? 0, color: seen.row[4] };
  }
  private async load(): Promise<void> {
    const mine = ++this.turn;
    const worn = this.worn(this.piece);
    const [gems, stones, piece] = await Promise.all([Promise.all(Array.from({ length: HOLES }, (_, index) => this.stone(worn?.gems?.[index]))), Promise.all(this.seal.holes.map((id) => this.stone(id))), worn && see(worn)]);
    if (mine !== this.turn || !this.box) return;
    [this.gems, this.stones] = [gems, stones];
    this.draw(piece);
  }

  private draw(own: Seen | undefined): void {
    const part = (name: string, index: number): HTMLElement => {
      const [left, top, width, height] = BODY[index]!;
      const one = Object.assign(make("button", "seal-part"), { type: "button", ariaLabel: name, ariaPressed: String(index + 1 === this.piece) });
      one.style.setProperty("--at", String(index));
      one.addEventListener("click", () => { this.piece = index + 1; this.hole = 0; this.renew(); });
      return at(hint(one, name), LEFT + left, TOP + top, width, height);
    };
    const act = (kind: string, words: string, left: number, done: () => void): HTMLElement => {
      const one = Object.assign(make("button", `seal-act ${kind}`), { type: "button", ariaLabel: words, disabled: this.isBusy });
      one.addEventListener("click", () => { if (this.piece !== NONE) done(); });
      return at(one, left, 318, 79, 41);
    };
    const ring = at(make("div", "seal-ring"), 175, 247, 578, 79);
    ring.style.setProperty("--at", String(this.seal.level - 1));
    const name = at(make("div", "seal-name"), 183, 175, 67, 28);
    name.style.setProperty("--at", String(this.piece - 1));
    this.body.replaceChildren(ring, ...PARTS.map(part), ...(own ? [at(hint(slot(own.item), () => explain(own)), 199, 74, PLACE, PLACE)] : []), ...(this.piece === NONE ? [] : [name]),
      ...Array.from({ length: HOLES }, (_, index) => this.column(index)).flat(), act("raise", this.word(6), 342, () => this.raise()), act("clear", this.word(21), 462, () => this.clear()), ...this.small.draw(this.taker()),
      autoPress([272, 327, 64, 23], this.piece === NONE || this.isBusy || this.seal.level >= TOP_LEVEL, () => ({ session: this.session, tell: this.tell, over: this.body, name: `${this.word(6)}: ${PARTS[this.piece - 1]!}`, rise: { kind: "seal", target: this.piece }, changed: ({ data }) => { if (data) this.seals = sealsOf(data); this.renew(); } })));
    this.drawWords();
  }
  private column(index: number): readonly HTMLElement[] {
    const { arrows, pairs, props } = this.data!;
    const [left, gem, stone, hole] = [FIRST_COLUMN + index * COLUMN, this.gems[index], this.stones[index], this.seal.holes[index]];
    const both = togetherOf(this.data!, gem, stone, this.seal.level);
    const state = !gem || !stone ? 0 : isWeak(gem, stone) ? 2 : 1;
    const arrow = (picture: string, top: number): HTMLElement => at(Object.assign(make("img"), { src: `/art/icons/${picture}`, alt: "" }), left, top, 35, 51);
    const upper = gem ? hint(slot(gem.seen.item), () => explain(gem.seen)) : slot(undefined);
    const lower: HTMLElement = hole === undefined ? make("button", "seal-closed") : stone ? hint(slot(stone.seen.item, () => this.takeOut(index)), () => explain(stone.seen)) : slot(undefined, () => { this.hole = index; this.drawWords(); this.small.draw(this.taker(index)); this.small.open(lower); });
    if (hole === undefined) { Object.assign(lower, { type: "button", ariaLabel: `${this.word(7)} ${index + 1}` }); hint(lower, this.word(4)); lower.addEventListener("click", () => this.openHole(index)); }
    this.draggable(lower, index, stone !== undefined);
    const words = both ? `${props[both[0]] ?? ""} +${number.format(both[1])}` : "";
    const sum = make("span", "seal-sum");
    const icon = (both && gem && stone ? pairs[`${Math.min(gem.prop, stone.prop)}-${Math.max(gem.prop, stone.prop)}`]?.[0] : undefined) ?? NO_ICON;
    sum.style.setProperty("--column", String((icon - 1) % ICONS_IN_ROW));
    sum.style.setProperty("--row", String(Math.floor((icon - 1) / ICONS_IN_ROW)));
    const all = [at(upper, left, 74, PLACE, PLACE), arrow(arrows[state]!, 114), at(lower, left, 171, PLACE, PLACE), arrow(arrows[state + 3]!, 211), at(hint(sum, both ? words : this.word(31)), left, 268, PLACE, PLACE)];
    for (const one of all) one.addEventListener("pointerenter", () => { this.hole = index; this.drawWords(); });
    return all;
  }
  /** A stone from the bag goes into the hole; one from another hole changes places with what lies here. */
  private draggable(one: HTMLElement, index: number, isFilled: boolean): void {
    if (isFilled) dragged(one, HOLE_PLACE + index);
    takesDrops(one, (from) => {
      const other = from - HOLE_PLACE;
      if (other === index || this.seal.holes[index] === undefined) return;
      if (other >= 0) return this.run("stoneSealSwapStone", this.piece, other + 1, index + 1);
      this.putFrom(from, index);
    });
  }
  private putFrom(from: number, hole: number): void {
    const thing = this.stonesInBag().find(({ place }) => place === from);
    if (thing) this.put(thing, hole); else this.tell("Lỗ phong ấn chỉ nhận bảo thạch.");
  }
  /** What the small box fills: the hole that was pressed when it is free, else the first free one. */
  private taker(chosen = -1): GemTaker {
    const free = freeIn(this.seal, chosen);
    const hole = this.piece === NONE ? "Hãy chọn trang bị ở hình bên trái trước." : free >= 0 ? free : openIn(this.seal) === 0 ? this.word(5) : FULL;
    return {
      hole, gems: () => this.stonesInBag(), put: (gem) => this.put(gem, free),
      takeDrop: (from) => { if (typeof hole === "string") this.tell(hole); else if (from < HOLE_PLACE) this.putFrom(from, free); },
      adds: async (gem) => {
        const [above, stone] = [this.gems[free], await this.stone(gem.template)];
        const both = togetherOf(this.data!, above, stone, this.seal.level);
        return both ? `${this.word(26)} ${this.data!.props[both[0]] ?? ""} +${number.format(both[1])}` : isWeak(above, stone) ? "Cùng loại với ngọc phía trên: ngọc này không cộng thuộc tính." : `${this.word(26)} ${this.word(27)}`;
      },
    };
  }
  private stonesInBag(): readonly Owned[] { return bagOf(this.session.things, (thing) => isGem(thing, this.craft!)); }
  private drawWords(): void {
    const { props } = this.data!;
    const [gem, stone, level] = [this.gems[this.hole], this.stones[this.hole], this.seal.level];
    const amount = (one: Stone): string => (one.prop > 0 ? `${this.gemNames[one.prop] ?? ""} +${number.format(one.amount)}` : this.word(39));
    const both = togetherOf(this.data!, gem, stone, level);
    const isWeakened = isWeak(gem, stone);
    const below = this.piece !== NONE && this.seal.holes[this.hole] === undefined ? this.word(23) : !stone ? this.word(24) : isWeakened ? `${this.gemNames[stone.prop] ?? ""} +0` : amount(stone);
    const row = (head: string, value: string, top: number, weak = ""): HTMLElement => {
      const one = line(head, [75, top, 280, 20], { color: YELLOW, bold: true });
      one.append(make("span", "seal-value", value), make("span", "seal-weak", weak));
      return one;
    };
    const heading = line(this.word(25).split("(")[0]!, [75, 378, 280, 20], { color: YELLOW, bold: true });
    heading.append("(", make("span", "seal-value", String(this.hole + 1)), ")");
    const all = this.gems.flatMap((one, index) => { const sum = togetherOf(this.data!, one, this.stones[index], level); return sum ? [make("span", "", `${props[sum[0]] ?? ""} +${sum[1]}`)] : []; });
    this.words.replaceChildren(heading, row(this.word(1), gem ? amount(gem) : this.word(22), 413), row(this.word(2), below, 433, isWeakened ? this.word(28) : ""),
      row(this.word(26), both ? `${props[both[0]] ?? ""} +${both[1]}` : this.word(27), 453), ...(this.piece === NONE ? [] : [line(this.word(3, level), [420, 378, 300, 20], { color: HEAD, bold: true })]), at(make("div", "seal-all scroll", ...all), 420, 398, 330, 84));
  }
  private run(call: string, ...args: readonly Value[]): void {
    if (this.isBusy) return;
    this.isBusy = true;
    void attempt(this.session, this.tell, this.session.askUnless(FAILED, call, ...args).then((answer) => {
      const news = dict(answer);
      if (news.flag) this.seals = sealsOf(news.data);
    }), FAILED).finally(() => { this.isBusy = false; this.renew(); });
  }
  private put(thing: Owned, hole: number): void {
    const free = freeIn(this.seal, hole);
    if (free < 0) return this.tell(openIn(this.seal) === 0 ? this.word(5) : FULL);
    this.run("stoneSealSetStone", this.piece, free + 1, thing.id, false);
  }
  private takeOut(index: number): void { askBox(this.ui, NAME, `Gỡ ${this.stones[index]?.seen.item.name ?? "bảo thạch"} khỏi lỗ phong ấn ${index + 1}?`, () => this.run("stoneSealRemoveStone", this.piece, index + 1)); }
  private clear(): void {
    askBox(this.ui, NAME, this.word(32), () => this.run("stoneSealRemoveAllStone", this.piece));
  }
  /** The small window that asks before dust and diamonds are spent. */
  private pay(title: string, head: string, needs: string, rows: readonly (readonly [words: (count: number) => string, need: number, own: number])[], yes: string, done: () => void): void {
    const close = (): void => dropWindow(box);
    const isEnough = rows.every(([, need, own]) => own >= need);
    const box: HTMLElement = originalWindow(title, { width: 280, height: 250 }, close, at(make("div", "well"), 5, 39, 270, 185), at(make("div", "seal-pay"), 5, 39, 270, 185), line(head, [20, 54, 240, 20], { color: CYAN, bold: true }),
      line(needs, [20, 74, 240, 20], { color: CYAN, bold: true }), line(this.word(12), [20, 134, 240, 20], { color: GREEN, bold: true }),
      ...rows.flatMap(([words, need, own], index) => [line(words(need), [80, 94 + index * 20, 190, 20], { color: CYAN, bold: true }), line(words(own), [80, 154 + index * 20, 190, 20], { color: own < need ? RED : GREEN, bold: true })]),
      press(yes, [105, 199, 70, 22], "plain", () => { if (!isEnough) return this.tell("Không đủ nguyên liệu."); close(); done(); }));
    showWindow(this.ui, box);
  }
  private get dust(): number { return numberOf(this.session.self, "stoneSealPoint"); }
  private openHole(index: number): void {
    if (index < 0 || this.isBusy || this.piece === NONE) return;
    const { dust, color } = openCost(this.seal);
    const owned = bagOf(this.session.things, (thing) => thing.template === DIAMOND && thing.color === color);
    this.pay(this.word(7), this.word(8, openIn(this.seal)), this.word(9), [[(count) => this.word(10, count), dust, this.dust], [(count) => this.word(11, count).replace("{level}", String(color + 1)), 1, owned.reduce((sum, { count }) => sum + count, 0)]], this.word(7),
      () => this.run("stoneSealBore", this.piece, index + 1, 2, owned[0]!.id));
  }
  private raise(): void {
    const { seal } = this;
    if (seal.level >= TOP_LEVEL) return showBox(this.ui, this.word(33), this.word(33), "Có");
    this.pay(this.word(6), this.word(13, seal.level), this.word(14), [[(count) => this.word(10, count), raiseCost(seal), this.dust]], this.word(16), () => this.run("stoneSealSuccinct", this.piece, 3));
  }
}
