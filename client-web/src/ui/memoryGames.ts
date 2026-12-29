/** "Thẻ Bài Kỳ Diệu" (six cards to remember) and "Ma Trận Bắt Thú" (pairs, against a player of the game), in the places of the original. */
import { CARDS, LOOK_TIME, PAIRS, PAIRS_TO_WIN, picked, SHOWN, shuffled, type Named } from "../game/smallGames.ts";
import type { Session } from "../game/session.ts";
import { portraitOf } from "../world/look.ts";
import { make } from "./dom.ts";
import { press } from "./exact.ts";
import { at } from "./original.ts";
import { SmallGame } from "./smallGame.ts";

const STEP = 42;
const BACK_TIME = 1000;
const PAIR_ROW = 4;
const SAYINGS = ["Cẩn thận nhé, đến lượt ta đây ~~", "Để ta kiểm tra trí nhớ của ngươi", "Ờm để ta xem thử, ta nhớ là lá bài này đây", "Cuối cùng là lá bài nào đây?"];

export class CardGame extends SmallGame {
  private cards: readonly Named[] = [];
  private asked: readonly Named[] = [];
  private laid: readonly (Named | undefined)[] = [];
  private isShown = false;
  /** A lost game stands until a new round is opened. */
  private isLost = false;
  constructor(session: Session, ui: HTMLElement, tell: (words: string) => void) { super("hideAndSeek", { width: 470, height: 350 }, session, ui, tell); }
  protected clear(): void { [this.cards, this.asked, this.laid, this.isShown, this.isLost] = [picked(this.data.pets, CARDS), [], Array.from({ length: SHOWN }, () => undefined), false, false]; }
  protected begin(): void {
    [this.asked, this.isShown] = [picked(this.cards, SHOWN), true];
    this.later(LOOK_TIME, () => { this.isShown = false; this.draw(); });
  }
  private lay(card: Named): void {
    const free = this.laid.indexOf(undefined);
    if (!this.isPlaying || free < 0) return;
    this.laid = this.laid.with(free, card);
    this.draw();
  }
  private take(index: number): void { if (this.isPlaying) { this.laid = this.laid.with(index, undefined); this.draw(); } }
  private check(): void {
    this.isShown = true;
    this.finish(this.asked.every((card, index) => card === this.laid[index]));
    this.draw();
  }
  protected override ended(hasWon: boolean): void { this.isLost = !hasWon; }
  private buttons(): readonly HTMLElement[] {
    const go = this.goButton([81, 311, 80, 23]);
    if (!this.isLost) return [go, this.prizeButton([339, 265, 80, 23])];
    go.disabled = true;
    return [go, press("Mở vòng mới", [339, 265, 80, 23], "plain", () => { this.clear(); this.draw(); })];
  }
  protected inside(): readonly HTMLElement[] {
    const { played, total, wins, losses } = this.plays;
    const sure = press("Xác định", [169, 311, 80, 23], "plain", () => this.check());
    sure.disabled = !this.isPlaying || this.isShown;
    return [at(make("div", "well"), 21, 160, 260, 135), at(make("div", "well"), 314, 54, 130, 50), at(make("div", "well"), 314, 189, 130, 68),
      ...Array.from({ length: SHOWN }, (_, index) => this.place(this.isShown ? this.asked[index] : undefined, `Thẻ cần nhớ ${index + 1}`, [27 + index * STEP, 50], undefined, { isShut: true })),
      ...this.laid.map((card, index) => this.place(card, `Ô trả lời ${index + 1}`, [27 + index * STEP, 100], () => this.take(index))),
      ...this.cards.map((card, index) => this.place(card, "", [28 + (index % SHOWN) * STEP, 170 + Math.floor(index / SHOWN) * 40], () => this.lay(card))),
      this.stat(`Số lần:${played}/${total}`, [329, 69, 100, 20]), this.moreButton([339, 128, 80, 23]), this.stat(`Đúng:${wins}`, [329, 204, 100, 20]), this.stat(`Sai:${losses}`, [329, 225, 100, 20]),
      ...this.buttons(), sure];
  }
}

export class PairGame extends SmallGame {
  private cards: readonly Named[] = [];
  private turned: readonly number[] = [];
  private found: ReadonlySet<number> = new Set();
  private won = { mine: 0, theirs: 0 };
  private isMine = true;
  private saying = "";
  constructor(session: Session, ui: HTMLElement, tell: (words: string) => void) { super("TwoSame", { width: 500, height: 320 }, session, ui, tell); }
  protected clear(): void { [this.cards, this.turned, this.found, this.won, this.isMine, this.saying] = [[], [], new Set(), { mine: 0, theirs: 0 }, true, ""]; }
  protected begin(): void { const pets = picked(this.data.pets, PAIRS); this.cards = shuffled([...pets, ...pets]); }
  private turn(index: number): void {
    if (!this.isPlaying || this.turned.length > 1 || this.turned.includes(index) || this.found.has(index)) return;
    this.turned = [...this.turned, index];
    if (this.turned.length === 2) this.compare();
    this.draw();
  }
  private compare(): void {
    const [one, two] = this.turned as readonly [number, number];
    if (this.cards[one] !== this.cards[two]) return this.later(BACK_TIME, () => this.next());
    this.found = new Set([...this.found, one, two]);
    this.won = this.isMine ? { ...this.won, mine: this.won.mine + 1 } : { ...this.won, theirs: this.won.theirs + 1 };
    if (Math.max(this.won.mine, this.won.theirs) >= PAIRS_TO_WIN) return this.finish(this.isMine);
    this.next();
  }
  protected override ended(hasWon: boolean): void { if (!hasWon) [this.cards, this.turned, this.found] = [[], [], new Set()]; }
  private next(): void {
    [this.turned, this.isMine, this.saying] = [[], !this.isMine, ""];
    if (!this.isMine) {
      this.saying = picked(SAYINGS, 1)[0]!;
      const left = this.cards.map((_, index) => index).filter((index) => !this.found.has(index));
      this.turned = picked(left, 2);
      this.compare();
    }
    this.draw();
  }
  protected inside(): readonly HTMLElement[] {
    const { played, total, wins, losses } = this.plays;
    const face = (source: string): HTMLImageElement => Object.assign(make("img"), { src: source, alt: "" });
    const cards = Array.from({ length: PAIRS * 2 }, (_, index) => {
      const place = this.place(this.found.has(index) || this.turned.includes(index) ? this.cards[index] : undefined, `Lá bài ${index + 1}`, [164 + (index % PAIR_ROW) * STEP, 83 + Math.floor(index / PAIR_ROW) * 40], () => { if (this.isMine) this.turn(index); }, { isShut: this.cards.length === 0 });
      return place;
    });
    return [at(make("div", "well"), 5, 40, 130, 170), at(face(portraitOf(String(this.session.self.iconCode ?? "")) ?? ""), 15, 50, 49, 47), ...[`Thành công:${this.won.mine}/${PAIRS}`, `Số lần:${played}/${total}`, `Đúng:${wins}`, `Sai:${losses}`].map((words, index) => this.stat(words, [5, 105 + index * 25, 130, 20], "center")), this.moreButton([30, 220, 80, 23]),
      at(make("div", "well"), 155, 73, 180, 176), ...cards,
      at(make("div", "well"), 360, 150, 130, 150), at(make("div", "small-game-saying", this.saying), 375, 160, 100, 47), this.stat(`Thành công:${this.won.theirs}/${PAIRS}`, [360, 215, 130, 20], "center"), at(face(`/art/icons/${this.data.foe}`), 442, 252, 38, 38),
      this.goButton([160, 280, 80, 23]), this.prizeButton([260, 280, 80, 23])];
  }
}
