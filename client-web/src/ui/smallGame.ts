/** What the four games of the festival share: the plays of the day, buying more, the end of a game and its prize. */
import { GAMES, playsOf, type GameKey, type Named, type Plays, type Rule, type SmallGamesData } from "../game/smallGames.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, showBox } from "./ask.ts";
import { smallGamesData } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, type Look, type Spot } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow, type Size } from "./original.ts";

const [WON, LOST, NO_PLAYS] = ["Chúc mừng bạn đã chiến thắng, hãy tiếp tục tiến lên!", "Rất tiếc, bạn đã thua. Cố lên, đừng nản lòng!", "Bạn đã hết lượt tham gia"];

export abstract class SmallGame {
  protected plays: Plays = { played: 0, total: 0, wins: 0, losses: 0, hasPrize: false };
  protected isPlaying = false;
  protected data!: SmallGamesData;
  protected readonly rule: Rule;
  private box: HTMLElement | undefined;
  private isBusy = false;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly body = make("div");

  constructor(key: GameKey, private readonly size: Size, protected readonly session: Session, protected readonly ui: HTMLElement, protected readonly tell: (words: string) => void) { this.rule = GAMES.find((one) => one.key === key)!; }
  protected abstract inside(): readonly HTMLElement[];
  /** Lays out a new game. */
  protected abstract begin(): void;
  /** Clears what the last game left. */
  protected abstract clear(): void;
  protected resume(): void { /* Only a race goes on where it was left. */ }
  protected ended(_hasWon: boolean): void { /* What a game leaves to be seen after its end. */ }

  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${this.rule.name}.`);
  }
  private close(): void { this.stop(); dropWindow(this.box); this.box = undefined; }
  private stop(): void { for (const timer of this.timers) clearTimeout(timer); this.timers.clear(); this.isPlaying = false; }
  private async open(): Promise<void> {
    this.data = await smallGamesData();
    await this.read();
    if (this.box) return;
    this.box = originalWindow(this.rule.name, this.size, () => this.close(), this.body);
    this.box.classList.add("small-game");
    this.clear();
    this.resume();
    this.draw();
    showWindow(this.ui, this.box);
  }
  private async read(): Promise<void> { this.plays = playsOf(await this.session.ask("getSmallGameStatus", this.rule.key), this.rule.key); }
  protected draw(): void { this.body.replaceChildren(...this.inside()); }
  /** Something that happens later, unless the window closes first. */
  protected later(wait: number, done: () => void): void {
    const timer = setTimeout(() => { this.timers.delete(timer); done(); }, wait);
    this.timers.add(timer);
  }

  protected stat(words: string, spot: Spot, align: Look["align"] = "left"): HTMLElement { return line(words, spot, { size: 14, align: align! }); }
  protected goButton(spot: Spot): HTMLButtonElement {
    const button = press("GO", spot, "plain", () => {
      if (this.plays.played >= this.plays.total) return this.tell(NO_PLAYS);
      this.clear();
      this.isPlaying = true;
      this.begin();
      this.draw();
    });
    button.disabled = this.isPlaying || this.isBusy || this.plays.hasPrize;
    return button;
  }
  protected prizeButton(spot: Spot): HTMLButtonElement {
    const button = press("Nhận thưởng", spot, "plain", () => this.change("getSmallGameAward", "Chưa nhận được thưởng.", () => this.clear()));
    button.disabled = !this.plays.hasPrize || this.isBusy;
    return button;
  }
  protected moreButton(spot: Spot): HTMLElement {
    const { name, most, gold } = this.rule;
    return hint(press("Số dư", spot, "plain", () => {
      if (this.plays.total >= most) return showBox(this.ui, name, "Số lần đã vượt giới hạn!");
      askBox(this.ui, name, `Xác nhận hao phí ${gold} vàng để tăng số lần?`, () => this.change("addSmallGameTime", "Chưa thêm được lượt.", () => undefined));
    }), `Thêm lượt chơi: ${gold} vàng một lần, tối đa ${most} lượt mỗi ngày`);
  }
  /** Tells the server how the game ended. */
  protected finish(hasWon: boolean): void {
    this.isPlaying = false;
    this.change("saveSmallGame", "Chưa lưu được kết quả.", () => { this.ended(hasWon); this.tell(hasWon ? WON : LOST); }, hasWon);
  }
  private change(call: string, failed: string, done: () => void, hasWon?: boolean): void {
    if (this.isBusy) return;
    this.isBusy = true;
    const args = hasWon === undefined ? [this.rule.key] : [this.rule.key, hasWon];
    void attempt(this.session, this.tell, this.session.ask(call, ...args).then(done), failed)
      .then(() => attempt(this.session, this.tell, this.read(), "Chưa đọc được số lượt."))
      .finally(() => { this.isBusy = false; if (this.box) this.draw(); });
  }
  /** A place of 34 dots. A shut one is pale. */
  protected place(one: Named | undefined, name: string, spot: readonly [left: number, top: number], done?: () => void, { count = 1, isShut = false }: { readonly count?: number; readonly isShut?: boolean } = {}): HTMLButtonElement {
    const button = slot(one && { name: one.name, picture: `/art/icons/${one.picture}`, quality: "common", count }, done);
    if (!one) button.ariaLabel = name;
    button.classList.toggle("small-game-shut", isShut && !one);
    return at(button, ...spot, 34, 34) as HTMLButtonElement;
  }
}
