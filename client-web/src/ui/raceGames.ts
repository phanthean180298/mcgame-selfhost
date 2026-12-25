/** "Năng Lượng Bảo Thạch" (stones of unknown weight in a chest) and "Cuộc Đua Kịch Tính" (a race with one die), in the places of the original. */
import { between, CHEST, CUT, CUTS, END, isNear, jump, moved, scaleWords, SQUARES, STONE_PLACES, thrown, WEIGHTS } from "../game/smallGames.ts";
import { dict } from "../game/battle.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { hint } from "./hover.ts";
import { at } from "./original.ts";
import { SmallGame } from "./smallGame.ts";

interface Laid { readonly kind: number; /** 0 until it lies in the chest for good. */ readonly weight: number }
const NOTHING: readonly (Laid | undefined)[] = Array.from({ length: STONE_PLACES }, () => undefined);

export class StoneGame extends SmallGame {
  private laid = NOTHING;
  private goal = 0;
  private cut = 0;
  private cuts: number = CUTS;
  private isOver = false;
  constructor(session: Session, ui: HTMLElement, tell: (words: string) => void) { super("magicPower", { width: 500, height: 380 }, session, ui, tell); }
  protected clear(): void { [this.laid, this.goal, this.cut, this.cuts, this.isOver] = [NOTHING, 0, 0, CUTS, false]; }
  protected begin(): void { this.goal = between(...CHEST); }
  private get weight(): number { return Math.max(0, this.laid.reduce((sum, one) => sum + (one?.weight ?? 0), 0) - this.cut); }
  private lay(kind: number): void {
    const free = this.laid.indexOf(undefined);
    if (!this.isPlaying || free < 0) return;
    this.laid = this.laid.with(free, { kind, weight: 0 });
    this.draw();
  }
  private take(index: number): void {
    const one = this.laid[index];
    if (!this.isPlaying || !one) return;
    if (one.weight > 0) return this.tell("Đã lưu lại bảo thạch, không thể xóa!");
    this.laid = this.laid.with(index, undefined);
    this.draw();
  }
  private add(): void {
    if (!this.laid.some((one) => one?.weight === 0)) return this.tell("Hãy đặt bảo thạch vào ô trống trước.");
    this.sure("Xác nhận thêm các bảo thạch đã đặt vào bảo rương?", () => { this.laid = this.laid.map((one) => (one?.weight === 0 ? { ...one, weight: between(...WEIGHTS[one.kind]!) } : one)); });
  }
  private less(): void { this.sure("Xác nhận giảm trọng lượng bảo rương?", () => { this.cuts -= 1; this.cut += Math.min(this.weight, between(...CUT)); }); }
  private end(): void { this.sure("Xác nhận xem kết quả? Không được hối hận nhé!", () => { this.isOver = true; this.finish(isNear(this.weight, this.goal)); }); }
  private sure(words: string, done: () => void): void { askBox(this.ui, this.rule.name, words, "Đồng ý", () => { if (!this.isPlaying) return; done(); this.draw(); }); }
  protected inside(): readonly HTMLElement[] {
    const { stones, cutter, chest } = this.data;
    const { played, total, wins, losses } = this.plays;
    const act = (words: string, spot: readonly [number, number, number, number], isOpen: boolean, done: () => void): HTMLElement => { const button = press(words, spot, "main", done); button.disabled = !this.isPlaying || !isOpen; return button; };
    return [at(make("div", "well"), 21, 58, 93, 176), ...stones.map((stone, kind) => hint(this.place(stone, "", [30 + (kind % 2) * 42, 68 + Math.floor(kind / 2) * 40], () => this.lay(kind)), `${stone.name}\nTrọng lượng: ${WEIGHTS[kind]!.join(" - ")}`)),
      at(make("div", "well"), 10, 240, 113, 77), ...[`Số lần: ${played}/${total}`, `Đúng: ${wins}`, `Sai: ${losses}`].map((words, index) => line(words, [14, 250 + index * 20, 105, 20], { align: "center" })),
      at(make("div", "well"), 142, 58, 180, 200), line(`Trọng lượng: ${this.isOver ? this.weight : scaleWords(this.weight)}`, [142, 68, 180, 20], { align: "center", color: "#ffd700" }),
      ...this.laid.map((one, index) => { const place = this.place(one && stones[one.kind], `Ô bảo thạch ${index + 1}`, [151 + (index % 4) * 42, 93 + Math.floor(index / 4) * 40], () => this.take(index)); place.classList.toggle("small-game-kept", Boolean(one?.weight)); return place; }),
      act("Thêm bảo thạch", [142, 270, 100, 23], true, () => this.add()), act("Kết quả", [252, 270, 70, 23], true, () => this.end()),
      at(make("div", "well"), 360, 58, 130, 200), at(Object.assign(make("img"), { src: `/art/icons/${chest}`, alt: "" }), 385, 68, 80, 75), line(this.goal ? String(this.goal) : "", [365, 146, 120, 22], { align: "center", size: 14, color: "#ffd700" }),
      this.place(cutter, "", [408, 176], undefined, this.cuts), act("Giảm", [395, 221, 60, 23], this.cuts > 0, () => this.less()), this.goButton([100, 340, 80, 23]), this.prizeButton([197, 340, 86, 23]), this.moreButton([300, 340, 80, 23])];
  }
}

const [ROLL, WAIT, JUMP, TURN] = [2000, 1000, 500, 100];
/** Left and top of the 49 squares, in steps of 36. */
const TRACK: readonly (readonly [number, number])[] = [
  ...Array.from({ length: 12 }, (_, at) => [at, 0] as const), [11, 1], ...Array.from({ length: 8 }, (_, at) => [11 - at, 2] as const), [4, 3], [4, 4], [3, 4], [2, 4], [2, 3], [2, 2], [1, 2], [0, 2], [0, 3], [0, 4], [0, 5],
  ...Array.from({ length: 6 }, (_, at) => [at, 6] as const), ...Array.from({ length: 5 }, (_, at) => [5 + at, 7] as const), [9, 6], [9, 5], [10, 5], [11, 5], [11, 6], [11, 7]];
type Who = "mine" | "theirs";

export class RaceGame extends SmallGame {
  private at: Readonly<Record<Who, number>> = { mine: 1, theirs: 1 };
  private who: Who = "mine";
  private face = 1;
  private isRolling = false;
  private isMoving = false;
  constructor(session: Session, ui: HTMLElement, tell: (words: string) => void) { super("speed", { width: 506, height: 416 }, session, ui, tell); }
  protected clear(): void { [this.at, this.who, this.face, this.isRolling, this.isMoving] = [{ mine: 1, theirs: 1 }, "mine", 1, false, false]; }
  protected begin(): void { /* Both stand on the first square. */ }
  protected override resume(): void { if (this.plays.race && !this.plays.hasPrize) [this.at, this.isPlaying] = [this.plays.race, true]; }
  private roll(): void {
    const face = thrown(this.face);
    [this.isRolling, this.isMoving] = [true, true];
    const turn = (left: number): void => {
      if (left > 0) { this.face = (this.face % 6) + 1; this.draw(); return this.later(TURN, () => turn(left - 1)); }
      [this.face, this.isRolling] = [face, false];
      this.go(face);
    };
    turn(ROLL / TURN);
  }
  private go(by: number): void {
    this.at = { ...this.at, [this.who]: moved(this.at[this.who], by) };
    this.draw();
    void this.land();
  }
  private async land(): Promise<void> {
    const { who } = this;
    const square = SQUARES.get(this.at[who]);
    if (who === "mine") {
      const asked = this.session.ask("getSmallGameStepAward", this.rule.key, square ?? "", this.at.mine, this.at.theirs).then((answer) => {
        const { val } = dict(answer);
        const words = square === "exp" ? `Chúc mừng nhận ${number.format(Number(val))} exp!` : square === "money" ? `Chúc mừng nhận ${number.format(Number(val))} ngân phiếu!` : square === "goods" ? "Chúc mừng nhận vật phẩm!" : "";
        if (words && Number(val) + Number(square === "goods") > 0) this.tell(words);
      });
      await attempt(this.session, this.tell, asked, "Chưa nhận được thưởng của ô này.");
      if (!this.isPlaying) return;
    }
    if (square === "step") {
      const by = jump();
      if (who === "mine") this.tell(by > 0 ? `Chúc mừng tiến ${by} bước!` : `Lùi ${-by} bước!`);
      return this.later(JUMP, () => this.go(by));
    }
    if (this.at[who] >= END) { this.isMoving = false; this.finish(who === "mine"); return this.draw(); }
    this.who = who === "mine" ? "theirs" : "mine";
    if (this.who === "theirs") return this.later(WAIT, () => this.roll());
    this.isMoving = false;
    this.draw();
  }
  protected inside(): readonly HTMLElement[] {
    const { squares, faces } = this.data;
    const { played, total, wins, losses } = this.plays;
    const track = TRACK.map(([x, y], index) => {
      const step = index + 1;
      const kind = step === 1 ? "start" : step === END ? "end" : SQUARES.get(step);
      const place = this.place(kind && squares[kind], `Ô ${step}`, [38 + x * 36, 73 + y * 36]);
      place.classList.toggle("small-game-mine", this.at.mine === step);
      place.classList.toggle("small-game-theirs", this.at.theirs === step);
      return place;
    });
    const roll = press("Đổ xúc xắc", [266, 288, 88, 23], "main", () => this.roll());
    roll.disabled = !this.isPlaying || this.isMoving;
    const die = at(Object.assign(make("img", this.isRolling ? "small-game-die rolling" : "small-game-die"), { src: `/art/icons/${faces[this.face - 1]!}`, alt: `Xúc xắc ${this.face}` }), 280, 212, 60, 60);
    return [at(make("div", "well"), 30, 40, 446, 22), ...[`Số lần: ${played}/${total}`, `Số lần thắng: ${wins}`, `Số lần thua: ${losses}`].map((words, index) => line(words, [70 + index * 125, 41, 120, 20], { align: "center" })),
      at(make("div", "well"), 30, 68, 446, 298), ...track, line("Khung xanh: bạn", [228, 184, 150, 18], { color: "#4fd8ff" }), line("Khung đỏ: đối thủ", [345, 184, 130, 18], { color: "#ff7a7a" }), die, roll, this.goButton([110, 378, 80, 23]), this.prizeButton([207, 378, 86, 23]), this.moreButton([310, 378, 80, 23])];
  }
}
