/** "Chuyên Gia Thuần Thú" (pairs of cards) and "Cửu Cung Đồ" (a sliding puzzle), in the places of the original. */
import { canSlide, CROWN, pairsOf, SIDE, slideOf, type Pairs, type Slide } from "../game/fair.ts";
import { dict } from "../game/battle.ts";
import type { Session } from "../game/session.ts";
import { make } from "./dom.ts";
import { adder, line, press, told } from "./exact.ts";
import { FairGame, OVER, photo, picture } from "./fairGame.ts";
import { at } from "./original.ts";

/** Two cards that do not match stay open for a moment, so that one can remember them. */
const [TRIES, MOVES, TURN, LOOK] = [10, 30, 330, 800];
const NO_MOVES = "Đã sử dụng hết!";
const LAST = "Kết thúc sự kiện thì không thể thao tác, chỉ có thể nhận thưởng";
const CARD_PLACES = { left: [16, 92, 168, 244], top: [12, 104, 196, 288] } as const;

export class PairsGame extends FairGame {
  private game: Pairs | undefined;
  private first: number | undefined;
  private isTurning = false;
  private turned: ReadonlySet<number> = new Set();
  private cards: readonly HTMLButtonElement[] = [];
  constructor(session: Session, ui: HTMLElement, tell: (words: string) => void) {
    super("Chuyên Gia Thuần Thú", { width: 560, height: 430 }, session, ui, tell);
    this.hear("onDuiduipengGetData", (news) => {
      this.game = pairsOf(news);
      [this.first, this.isTurning, this.cards] = [undefined, false, []];
      this.turned = new Set(this.game.cards.flatMap(({ isShown }, index) => (isShown ? [index] : [])));
      this.draw();
    });
    this.hear("onMinusTimeDuiduipengGame", (news) => { this.isTurning = false; this.count(dict(news ?? null).times); });
    this.hear("onCheckMatchDuiduipengGame", (news) => {
      const { times, notMatched } = dict(news ?? null);
      const back = dict(notMatched ?? null);
      this.count(times);
      this.first = undefined;
      if (!notMatched) { this.isTurning = false; return; }
      setTimeout(() => { for (const id of [back.id1, back.id2]) this.turn(Number(id), false); this.isTurning = false; }, LOOK);
    });
    this.hear("onbuyTimesDuiduipengGame", (news) => this.count(dict(news ?? null).times));
    this.hear("onGetDuiduipengGameAward", (news) => { if (this.game) this.game = { ...this.game, isOpen: false, score: Number(dict(news ?? null).score) || 0 }; this.draw(); });
  }
  protected begin(): void { this.session.sendOnly("getDuiduipengGameInfo"); }
  private count(left: unknown): void { if (this.game) this.game = { ...this.game, left: Number(left) || 0 }; this.draw(); }
  private turn(index: number, isShown: boolean): void {
    const next = new Set(this.turned);
    if (isShown) next.add(index); else next.delete(index);
    this.turned = next;
    this.cards[index]?.classList.toggle("shown", isShown);
  }
  private pick(index: number): void {
    if (!this.game?.isOpen) return this.tell(OVER);
    if (this.isTurning || this.turned.has(index)) return;
    if (this.first === undefined && this.game.left <= 0) return this.tell(NO_MOVES);
    this.isTurning = true;
    this.turn(index, true);
    const first = this.first;
    setTimeout(() => {
      if (!this.box) return;
      if (first === undefined) { this.first = index; this.session.sendOnly("minusDuiduipengGame", { id1: index, id2: -1 }); }
      else this.session.sendOnly("checkMatchDuiduipengGame", { id1: first, id2: index });
    }, TURN);
  }
  protected inside(): readonly Node[] | undefined {
    const { game } = this;
    if (!game) return undefined;
    if (this.cards.length === 0) this.cards = game.cards.map(({ kind }, index) => {
      const card = at(make("button", "fair-card", picture(photo("cardBack")), picture(photo(`card${kind}`))), 15 + CARD_PLACES.left[index % 4]!, 40 + CARD_PLACES.top[Math.floor(index / 4)]!, 60, 80);
      Object.assign(card, { type: "button", ariaLabel: `Lá bài ${index + 1}` });
      card.classList.toggle("shown", this.turned.has(index));
      card.addEventListener("click", () => this.pick(index));
      return card;
    });
    const take = press("Nhận", [426, 195, 38, 23], "plain", () => this.sure(LAST, () => this.session.sendOnly("getDuiduipengGameAward")));
    take.disabled = !game.isOpen;
    return [at(make("div", "well"), 15, 40, 320, 380), ...this.cards, at(make("div", "well"), 345, 40, 200, 190), line(`Điểm hôm nay:${game.score}`, [355, 50, 180, 20], { align: "center" }), at(picture(photo("pairsCover")), 400, 73, 90, 90),
      line(game.isOpen ? `Số lần: (${game.left}/${TRIES})` : "Sự kiện đã kết thúc", [374, 175, 123, 20], { align: "center" }), adder("Thêm 1 lần", 504, 174, () => (game.isOpen ? this.sure("Xác nhận dùng 20 Vàng để mua 1 lần?", () => this.session.sendOnly("buyTimesDuiduipengGame")) : this.tell(OVER))), take,
      told(this.data.rules.pairs, [345, 237, 200, 180])];
  }
}

const [STEP, TILE] = [115, 110];
export class SlideGame extends FairGame {
  private game: Slide | undefined;
  private tiles: readonly HTMLButtonElement[] = [];
  constructor(session: Session, ui: HTMLElement, tell: (words: string) => void) {
    super("Cửu Cung Đồ", { width: 700, height: 500 }, session, ui, tell);
    this.hear("onSudokuGetData", (news) => { this.game = slideOf(news); this.draw(); });
    this.hear("onMoveCardSudokuGame", (news) => { if (this.game) this.game = { ...slideOf(news), isOpen: this.game.isOpen, score: this.game.score }; this.draw(); });
    this.hear("onbuyTimesSudokuGame", (news) => { if (this.game) this.game = { ...this.game, left: Number(dict(news ?? null).times) || 0 }; this.draw(); });
    this.hear("onGetSudokuGameAward", (news) => { if (this.game) this.game = { ...this.game, isOpen: false, score: Number(dict(news ?? null).score) || 0 }; this.draw(); });
  }
  protected begin(): void { this.tiles = []; this.session.sendOnly("getSudokuGameInfo"); }
  private slide(tile: number): void {
    const place = this.game?.tiles.indexOf(tile) ?? -1;
    if (!this.game || !canSlide(this.game.tiles, place)) return;
    if (!this.game.isOpen) return this.tell(OVER);
    if (this.game.left <= 0) return this.tell(NO_MOVES);
    this.session.sendOnly("moveTileSudokuGame", place);
  }
  protected inside(): readonly Node[] | undefined {
    const { game } = this;
    if (!game) return undefined;
    if (this.tiles.length === 0) this.tiles = game.tiles.map((_, tile) => {
      const button = at(make("button", "fair-tile", picture(photo(`tile${tile}`)), picture(photo(`tileLit${tile}`), "", "lit")), 322, 125, TILE, TILE);
      Object.assign(button, { type: "button", ariaLabel: tile === CROWN ? "Vương miện" : `Ô số ${tile + 1}` });
      button.addEventListener("click", () => this.slide(tile));
      return button;
    });
    game.tiles.forEach((tile, place) => {
      const button = this.tiles[tile]!;
      button.style.transform = `translate(${(place % SIDE) * STEP}px, ${Math.floor(place / SIDE) * STEP}px)`;
      button.classList.toggle("free", game.isOpen && canSlide(game.tiles, place));
    });
    const take = press("Nhận", [634, 72, 38, 23], "plain", () => this.sure(LAST, () => this.session.sendOnly("getSudokuGameAward")));
    take.disabled = !game.isOpen;
    return [at(make("div", "well"), 14, 40, 285, 285), at(picture(photo("slideCover")), 15, 41, 283, 283), told(this.data.rules.slide, [14, 330, 285, 155]), at(make("div", "well"), 302, 40, 380, 445), at(make("div", "well"), 312, 115, 360, 360),
      line(`Di chuyển hôm nay: (${game.isOpen ? game.left : 0}/${MOVES})`, [312, 75, 138, 20]), adder("Thêm 5 lần", 452, 74, () => (game.isOpen ? this.sure("Xác nhận dùng 10 Vàng mua 5 lần?", () => this.session.sendOnly("buyTimesSudokuGame")) : this.tell(OVER))),
      line(`Điểm hôm nay:${game.score}`, [482, 75, 146, 20]), take, ...this.tiles];
  }
}
