/** "Ấn Thạch DURRAS" in the places of the original (StoneSealPanel): the worn pieces at the left, the ten gems of one piece, the stones below them and what both add. The picture of the body lies in a file this copy of the game does not have, so the own figure stands there between the pieces. Stones are dragged from the bag as in the original; a press on an empty hole lists them. */
import "./sealPanel.css";
import { dict } from "../game/battle.ts";
import { numberOf } from "../game/hero.ts";
import type { Owned } from "../game/items.ts";
import { freeIn, HOLES, isWeak, NO_SEAL, openCost, openIn, raiseCost, sealsOf, togetherOf, TOP_LEVEL, type Gem, type Seal, type SealData } from "../game/seals.ts";
import type { Session } from "../game/session.ts";
import { bagOf, DIAMOND, isGem, type Craft } from "../game/workshop.ts";
import type { Value } from "../net/channel.ts";
import { askBox, attempt } from "./ask.ts";
import { dragged, takesDrops } from "./carry.ts";
import { craftData, number, sealData, thingFacts, tipNames } from "./data.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { Figure } from "./figure.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see, type Seen } from "./itemView.ts";
import { at, dropWindow, listUnder, originalWindow, showWindow, tipOf } from "./original.ts";

const NAME = "Ấn Thạch DURRAS";
const [WIDE, TALL, PLACE, FIRST_COLUMN, COLUMN] = [782, 530, 34, 267, 48];
/** A stone that is dragged out of a hole tells its hole with a number that no place of the bag has. */
const HOLE_PLACE = 100_000;
const [YELLOW, CYAN, RED, GREEN] = ["#ffff7d", "#00ffff", "#ff0000", "#00ff00"];
const PARTS = ["Mũ", "Đai", "Vũ khí", "Áo", "Quần", "Trang sức 1", "Trợ thủ", "Dây chuyền", "Nhẫn", "Hộ vai", "Trang sức 2", "Giày"];
/** Which pieces stand at the left and at the right of the figure, from the top. */
const SIDES = [[1, 10, 4, 2, 5, 12], [8, 3, 7, 6, 11, 9]] as const;
const WEAPON = 3;
const FAILED = "Chưa làm được. Hãy thử lại.";
interface Stone extends Gem { readonly seen: Seen }

export class SealPanel {
  private box: HTMLElement | undefined;
  private data: SealData | undefined;
  private craft: Craft | undefined;
  private gemNames: Readonly<Record<number, string>> = {};
  private seals: ReadonlyMap<number, Seal> = new Map();
  private piece = WEAPON;
  private hole = 0;
  private turn = 0;
  private isBusy = false;
  private gems: readonly (Stone | undefined)[] = [];
  private stones: readonly (Stone | undefined)[] = [];
  private readonly body = make("div");
  private readonly words = make("div");
  private readonly figure = new Figure(84, 190);
  private readonly renew = (): void => { void this.load().catch((error: unknown) => console.warn("The seals could not be drawn.", error)); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.listen("stoneSealOnEquipChange", () => { if (this.box) this.renew(); });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    const [data, craft, names, answer] = await Promise.all([sealData(), craftData(), tipNames(), this.session.ask("stoneSealGetData")]);
    if (this.box) return;
    [this.data, this.craft, this.gemNames, this.seals, this.piece, this.hole] = [data, craft, names.gems, sealsOf(answer.data), WEAPON, 0];
    this.figure.show(String(this.session.self.resCode ?? ""), numberOf(this.session.self, "colorCode"));
    this.box = originalWindow(NAME, { width: WIDE, height: TALL }, () => this.close(), at(make("div", "well"), 15, 39, 752, 469), at(make("div", "seal-body", this.figure.view), 80, 74, 84, 230), this.body, this.words,
      press("Cách chơi", [657, 341, 75, 20], "plain", () => this.showRules()));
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
    const [gems, stones, pieces] = await Promise.all([
      Promise.all(Array.from({ length: HOLES }, (_, index) => this.stone(this.worn(this.piece)?.gems?.[index]))), Promise.all(this.seal.holes.map((id) => this.stone(id))),
      Promise.all(PARTS.map((_, index) => { const thing = this.worn(index + 1); return thing && see(thing); }))]);
    if (mine !== this.turn || !this.box) return;
    [this.gems, this.stones] = [gems, stones];
    this.draw(pieces);
  }

  private draw(pieces: readonly (Seen | undefined)[]): void {
    const own = pieces[this.piece - 1];
    const gear = SIDES.flatMap((side, right) => side.map((place, row) => {
      const seen = pieces[place - 1];
      const one = hint(slot(seen?.item, () => { this.piece = place; this.hole = 0; this.renew(); }), () => (seen ? explain(seen) : make("p", "", PARTS[place - 1]!)));
      one.classList.add("seal-gear");
      Object.assign(one, { ariaLabel: PARTS[place - 1]!, ariaPressed: String(place === this.piece) });
      return at(one, right === 0 ? 34 : 176, 62 + row * 42, PLACE, PLACE);
    }));
    const act = (words: string, left: number, done: () => void): HTMLElement => { const one = press(words, [left, 312, 104, 24], "main", done); one.disabled = this.isBusy; return one; };
    this.body.replaceChildren(...gear, line(own?.item.name ?? PARTS[this.piece - 1]!, [24, 318, 200, 20], { align: "center", color: YELLOW }), line(`${this.word(6)} Lv${this.seal.level}`, [24, 340, 200, 20], { align: "center", color: CYAN }),
      ...Array.from({ length: HOLES }, (_, index) => this.column(index)).flat(), act(this.word(6), 342, () => this.raise()), act(this.word(21), 462, () => this.clear()));
    this.drawWords();
  }
  private column(index: number): readonly HTMLElement[] {
    const { arrows, props } = this.data!;
    const [left, gem, stone, hole] = [FIRST_COLUMN + index * COLUMN, this.gems[index], this.stones[index], this.seal.holes[index]];
    const both = togetherOf(this.data!, gem, stone, this.seal.level);
    const state = !gem || !stone ? 0 : isWeak(gem, stone) ? 2 : 1;
    const arrow = (picture: string, top: number): HTMLElement => at(Object.assign(make("img"), { src: `/art/icons/${picture}`, alt: "" }), left, top, 35, 51);
    const isDrilled = this.worn(this.piece)?.gems?.[index] !== undefined;
    const upper = gem ? hint(slot(gem.seen.item), () => explain(gem.seen)) : slot(isDrilled ? undefined : "locked");
    const lower: HTMLElement = hole === undefined ? make("button", "seal-closed", "+") : stone ? hint(slot(stone.seen.item, () => this.takeOut(index)), () => explain(stone.seen)) : slot(undefined, () => { this.hole = index; this.drawWords(); this.listStones(lower); });
    if (hole === undefined) { Object.assign(lower, { type: "button", ariaLabel: `${this.word(7)} ${index + 1}` }); hint(lower, this.word(4)); lower.addEventListener("click", () => this.openHole(index)); }
    lower.classList.add("seal-hole");
    lower.ariaPressed = String(index === this.hole && hole === 0);
    this.draggable(lower, index, stone !== undefined);
    const words = both ? `${props[both[0]] ?? ""} +${number.format(both[1])}` : "";
    const sum = make("span", `seal-sum${both ? "" : " none"}`, both ? props[both[0]] ?? "" : "");
    const all = [at(upper, left, 74, PLACE, PLACE), arrow(arrows[state]!, 114), at(lower, left, 171, PLACE, PLACE), arrow(arrows[state + 3]!, 211), at(both ? hint(sum, words) : sum, left, 268, PLACE, PLACE)];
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
      const thing = this.stonesInBag().find(({ place }) => place === from);
      if (thing) this.put(thing, index); else this.tell("Lỗ phong ấn chỉ nhận bảo thạch.");
    });
  }
  private stonesInBag(): readonly Owned[] { return bagOf(this.session.things, (thing) => isGem(thing, this.craft!)); }
  private listStones(from: HTMLElement): void {
    const { box } = this;
    if (!box) return;
    const away = (): void => { tipOf(box, undefined); };
    void Promise.all(this.stonesInBag().map(see)).then((all) => {
      const lines = all.map(({ thing, item }) => {
        const one = make("button", "plate pick", slot(item), make("span", "", make("b", "", item.name)));
        one.type = "button";
        one.addEventListener("click", () => { away(); this.put(thing, this.hole); });
        return one;
      });
      listUnder(box, make("section", "picks", make("h3", "", "Bảo thạch"), ...(lines.length > 0 ? lines : [make("p", "soft", "Trong túi không có bảo thạch.")])), from, away);
    }).catch((error: unknown) => console.warn("The stones could not be listed.", error));
  }
  private drawWords(): void {
    const { props } = this.data!;
    const [gem, stone, level] = [this.gems[this.hole], this.stones[this.hole], this.seal.level];
    const amount = (one: Stone): string => (one.prop > 0 ? `${this.gemNames[one.prop] ?? ""} +${number.format(one.amount)}` : this.word(39));
    const both = togetherOf(this.data!, gem, stone, level);
    const isWeakened = isWeak(gem, stone);
    const below = this.seal.holes[this.hole] === undefined ? this.word(23) : !stone ? this.word(24) : isWeakened ? `${this.gemNames[stone.prop] ?? ""} +0 ${this.word(28)}` : amount(stone);
    const row = (head: string, value: string, top: number, color = CYAN): readonly HTMLElement[] => [line(head, [75, top, 160, 20], { color: YELLOW }), line(value, [238, top, 160, 20], { color })];
    const all = this.gems.flatMap((one, index) => { const sum = togetherOf(this.data!, one, this.stones[index], level); return sum ? [make("span", "", `${props[sum[0]] ?? ""} +${number.format(sum[1])}`)] : []; });
    this.words.replaceChildren(line(this.word(25, this.hole + 1), [75, 378, 280, 20], { color: YELLOW }), ...row(this.word(1), gem ? amount(gem) : this.word(22), 413), ...row(this.word(2), below, 433, isWeakened ? RED : CYAN),
      ...row(this.word(26), both ? `${props[both[0]] ?? ""} +${number.format(both[1])}` : this.word(27), 453), line(this.word(3, level), [420, 378, 300, 20], { color: YELLOW }), at(make("div", "seal-all scroll", ...all), 420, 398, 335, 100));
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
    if (free < 0) return this.tell(openIn(this.seal) === 0 ? this.word(5) : "Các lỗ phong ấn đã mở đều có bảo thạch.");
    this.run("stoneSealSetStone", this.piece, free + 1, thing.id, false);
  }
  private takeOut(index: number): void { askBox(this.ui, NAME, `Gỡ ${this.stones[index]?.seen.item.name ?? "bảo thạch"} khỏi lỗ phong ấn ${index + 1}?`, "Gỡ bỏ", () => this.run("stoneSealRemoveStone", this.piece, index + 1)); }
  private clear(): void {
    if (!this.seal.holes.some((id) => id)) return this.tell(this.word(24));
    askBox(this.ui, NAME, this.word(32), this.word(21), () => this.run("stoneSealRemoveAllStone", this.piece));
  }
  /** The small window that asks before dust and diamonds are spent. */
  private pay(title: string, head: string, needs: string, rows: readonly (readonly [words: (count: number) => string, need: number, own: number])[], yes: string, done: () => void): void {
    const close = (): void => dropWindow(box);
    const isEnough = rows.every(([, need, own]) => own >= need);
    const box: HTMLElement = originalWindow(title, { width: 280, height: 250 }, close, at(make("div", "well"), 10, 39, 260, 185), line(head, [20, 50, 240, 20], { align: "center", color: YELLOW }), line(needs, [24, 78, 110, 20], { color: YELLOW }), line(this.word(12), [148, 78, 110, 20], { color: YELLOW }),
      ...rows.flatMap(([words, need, own], index) => [line(words(need), [24, 104 + index * 24, 118, 20]), line(words(own), [148, 104 + index * 24, 118, 20], { color: own < need ? RED : GREEN })]),
      press(yes, [95, 186, 90, 24], "main", () => { if (!isEnough) return this.tell("Không đủ nguyên liệu."); close(); done(); }));
    showWindow(this.ui, box);
  }
  private get dust(): number { return numberOf(this.session.self, "stoneSealPoint"); }
  private openHole(index: number): void {
    if (index < 0 || this.isBusy) return;
    const { dust, color } = openCost(this.seal);
    const owned = bagOf(this.session.things, (thing) => thing.template === DIAMOND && thing.color === color);
    this.pay(this.word(7), this.word(8, openIn(this.seal)), this.word(9), [[(count) => this.word(10, count), dust, this.dust], [(count) => this.word(11, count).replace("{level}", String(color + 1)), 1, owned.reduce((sum, { count }) => sum + count, 0)]], this.word(7),
      () => this.run("stoneSealBore", this.piece, index + 1, 2, owned[0]!.id));
  }
  private raise(): void {
    const { seal } = this;
    if (seal.level >= TOP_LEVEL) return this.tell(this.word(33));
    this.pay(this.word(6), this.word(13, seal.level), this.word(14), [[(count) => this.word(10, count), raiseCost(seal), this.dust]], this.word(16), () => this.run("stoneSealSuccinct", this.piece, 3));
  }
  private showRules(): void { askBox(this.ui, this.word(29), this.word(30), "Đã hiểu", () => undefined); }
}
