/** "Siêu Trí Tuệ" (a cube laid flat), "Cao Thủ Xây Lắp" (water pipes) and "Thuật Sĩ Giả Kim" (gems), in the places of the original. */
import { dict, listOf } from "../game/battle.ts";
import { COLUMN, cubeOf, EMPTY, passing, pipeCells, PIPES_ACROSS, pipesOf, ROW, SIDE, SOURCE, type Cells, type Cube, type Pipes } from "../game/fair.ts";
import { ALCHEMIST, burstsOf, roundOf, type Round } from "../game/gems.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { make } from "./dom.ts";
import { adder, box, line, press, told, type Look } from "./exact.ts";
import { CYAN, drawing, FairGame, NOTE, OVER, photo, picture, PLAYED } from "./fairGame.ts";
import { GemBoard } from "./gemBoard.ts";
import { at } from "./original.ts";

const NO_MOVES = "Đã sử dụng hết!";
const COLOURS = ["Blue", "Green", "Purple", "Red", "White"];
const COLOUR_NAMES = ["Xanh dương", "Xanh lá", "Tím", "Đỏ", "Trắng"];
const [BIG, SMALL, SLIDE] = [55, 20, 400];
const [CUBE_LEFT, CUBE_TOP] = [71.5, 87];
const LINES = [0, 1, 2];
/** Up, down, left, right, with the kind of line and the direction that the server knows. */
const ARROWS = [["shang", COLUMN, 0, "lên"], ["xia", COLUMN, 1, "xuống"], ["zuo", ROW, 0, "sang trái"], ["you", ROW, 1, "sang phải"]] as const;

export class CubeGame extends FairGame {
  private game: Cube | undefined;
  private isTurning = false;
  private strips: { readonly kind: number; readonly line: number; readonly view: HTMLElement; readonly step: number }[] = [];
  constructor(session: Session, ui: HTMLElement, tell: (words: string) => void) { super("Siêu Trí Tuệ", { width: 560, height: 430 }, session, ui, tell); }
  protected begin(): void { this.isTurning = false; this.call("getMagicCubeData"); }
  private call(name: string, ...args: readonly Value[]): void { this.ask(async () => { this.game = cubeOf(await this.session.ask(name, ...args)); this.isTurning = false; }); }
  private turn(kind: number, index: number, direction: number): void {
    if (this.isTurning || !this.game) return;
    if (!this.game.isOpen) return this.tell(OVER);
    if (this.game.left <= 0) return this.tell("Không đủ lượt");
    this.isTurning = true;
    for (const { kind: own, line: at, view, step } of this.strips) if (own === kind && at === index) {
      const by = (direction === 0 ? -1 : 1) * step;
      view.style.transform = kind === ROW ? `translateX(${by}px)` : `translateY(${by}px)`;
    }
    setTimeout(() => { if (this.box) this.call("moveMagicCubeByClient", kind, index, direction); }, SLIDE);
  }
  /** Five cells in a line behind a hole that shows three of them. */
  private strip(kind: number, index: number, colours: readonly number[], isBig: boolean, left: number, top: number): HTMLElement {
    const [step, size] = isBig ? [BIG, "Big"] : [SMALL, "Small"];
    const view = make("div", "", ...colours.map((colour, place) => at(picture(drawing(`cube${COLOURS[colour]}${size}`)), kind === ROW ? (place - 1) * step : 0, kind === ROW ? 0 : (place - 1) * step, step, step)));
    this.strips.push({ kind, line: index, view, step });
    return at(make("div", "fair-strip", view), left, top, kind === ROW ? step * SIDE : step, kind === ROW ? step : step * SIDE);
  }
  private change(row: number, column: number): void {
    if (!this.game?.isOpen) return this.tell(OVER);
    this.sure("Xác nhận tiêu phí 100 Vàng đổi rubik này?", () => this.call("replaceMagicCube", row, column));
  }
  protected inside(): readonly Node[] | undefined {
    const { game } = this;
    if (!game || this.isTurning) return undefined;
    this.strips = [];
    const { middle, sides: { left, right, top, bottom } } = game;
    const column = (side: Cells, index: number): readonly number[] => side.map((row) => row[index]!);
    const [low, high] = [0, SIDE - 1];
    const strips = LINES.flatMap((index) => {
      const across = CUBE_LEFT + BIG * (index + 1);
      const down = CUBE_TOP + BIG * (index + 1);
      return [this.strip(ROW, index, [right[index]![high]!, ...left[index]!, middle[index]![low]!], false, 46.5, 159.5 + BIG * index), this.strip(ROW, index, [middle[index]![high]!, ...right[index]!, left[index]![low]!], false, 311.5, 159.5 + BIG * index),
        this.strip(COLUMN, index, [bottom[high]![index]!, ...column(top, index), middle[low]![index]!], false, 144 + BIG * index, 62), this.strip(COLUMN, index, [middle[high]![index]!, ...column(bottom, index), top[low]![index]!], false, 144 + BIG * index, 327),
        this.strip(ROW, index, passing(game, ROW, index), true, CUBE_LEFT + BIG, down), Object.assign(this.strip(COLUMN, index, passing(game, COLUMN, index), true, across, CUBE_TOP + BIG), { hidden: true })];
    });
    const arrows = LINES.flatMap((index) => ARROWS.flatMap(([name, kind, direction, words], number) => {
      const off = number % 2 === 0 ? 0 : BIG / 2;
      const spots = kind === COLUMN ? [[CUBE_LEFT + BIG * (index + 1) + off, CUBE_TOP + BIG - 20], [CUBE_LEFT + BIG * (index + 1) + off, CUBE_TOP + BIG * 4]] as const : [[CUBE_LEFT + BIG - 20, CUBE_TOP + BIG * (index + 1) + off], [CUBE_LEFT + BIG * 4, CUBE_TOP + BIG * (index + 1) + off]] as const;
      return spots.map(([x, y]) => {
        const button = at(make("button", "fair-arrow", picture(drawing(name)), picture(drawing(`${name}L`), "", "lit")), x, y, kind === COLUMN ? BIG / 2 : 20, kind === COLUMN ? 20 : BIG / 2);
        Object.assign(button, { type: "button", ariaLabel: `Đẩy ${kind === ROW ? "hàng" : "cột"} ${index + 1} ${words}` });
        button.addEventListener("click", () => this.showLine(kind, () => this.turn(kind, index, direction)));
        return button;
      });
    }));
    const cells = LINES.flatMap((row) => LINES.map((index) => {
      const cell = at(make("button", "fair-cell"), CUBE_LEFT + BIG * (index + 1), CUBE_TOP + BIG * (row + 1), BIG, BIG);
      Object.assign(cell, { type: "button", ariaLabel: `Ô hàng ${row + 1} cột ${index + 1}: ${COLOUR_NAMES[middle[row]![index]!]}` });
      cell.addEventListener("click", () => this.change(row, index));
      return cell;
    }));
    const play = (done: () => void): void => (game.isOpen ? done() : this.tell(OVER));
    return [at(picture(photo("cube"), "", "fair-ground"), 9, 36, 400, 375), ...strips, ...cells, ...arrows, line(`Số lần (${game.left}/${game.total})`, [269, 43, 107, 20], { color: CYAN, align: "right" }), adder("Thêm lần di chuyển", 376, 42, () => play(() => this.sure("Xác nhận tiêu phí 10 Vàng tăng số lần di chuyển?", () => this.call("addmoveMagicCubeTimes")))),
      press("Xác nhận", [311.5, 60, 59, 23], "plain", () => play(() => this.ask(async () => { await this.session.askNumber("endMagicCubeGame"); this.game = cubeOf(await this.session.ask("getMagicCubeData")); }))),
      ...this.side(game.score, "Đổi ô", this.data.rules.cube, at(picture(drawing(`cube${COLOURS[game.spare]}Big`), COLOUR_NAMES[game.spare]), 455.5, 100, BIG, BIG), press("Đổi màu", [455, 176, 55, 23], "plain", () => play(() => this.sure("Xác nhận tiêu phí 10 Vàng đổi màu rubik?", () => this.call("changeMagicCube")))))];
  }
  /** The middle is laid once in rows and once in columns: only the one that is about to move is on show. */
  private showLine(kind: number, then: () => void): void {
    if (this.isTurning) return;
    for (const { kind: own, view, step } of this.strips) if (step === BIG) view.parentElement!.hidden = own !== kind;
    requestAnimationFrame(then);
  }
}

const [PIPE, PIPES_LEFT, PIPES_TOP, FLOW] = [50, 298, 161, 1250];
const NUMBERS: Look = { align: "center", color: CYAN, bold: true };
export class PipesGame extends FairGame {
  private game: Pipes | undefined;
  private isQuiet = false;
  private water: HTMLElement | undefined;
  constructor(session: Session, ui: HTMLElement, tell: (words: string) => void) {
    super("Cao Thủ Xây Lắp", { width: 700, height: 500 }, session, ui, tell);
    this.hear("onWastelandGetData", (news) => { this.water = undefined; this.game = pipesOf(news); this.draw(); if (!this.game.isOpen) this.notice(PLAYED); });
    this.hear("onWastelandSetBox", (news) => {
      const { flag, queue, index, type } = dict(news ?? null);
      if (flag === true && this.game) this.game = { ...this.game, next: Number(listOf(queue ?? null)[0] ?? EMPTY), cells: this.game.cells.with(Number(index), { kind: Number(type), isWet: false }) };
      this.draw();
    });
    this.hear("onWastelandGetAward", (news) => {
      const { data, score } = dict(news ?? null);
      if (!this.game) return;
      this.water = this.field(this.game, "fair-dry");
      this.game = { ...this.game, isOpen: false, cells: pipeCells(data), score: Number(score) || 0 };
      this.draw();
      setTimeout(() => { this.water?.remove(); this.water = undefined; }, FLOW);
    });
  }
  protected begin(): void { this.session.sendOnly("summerGameWasteland"); }
  private lay(index: number): void {
    const { game } = this;
    if (!game) return;
    if (!game.isOpen) return this.tell(OVER);
    if (game.cells[index]!.kind === EMPTY) return this.session.sendOnly("wastelandSetBox", index);
    if (index === SOURCE) return this.tell("Không được đổi ống!");
    const change = (): void => this.session.sendOnly("wastelandChangeBox", index);
    if (this.isQuiet) return change();
    this.sure("Xác nhận tiêu phí 20 Vàng để đổi?", change);
  }
  private take(): void {
    if (!this.game?.isOpen) return this.tell(OVER);
    if (this.game.cells.some(({ kind }) => kind === EMPTY)) return this.tell("Bố trí toàn bộ!");
    this.sure("Xác nhận tưới nước và nhận thưởng? Sau khi đã tưới nước thì không thay đổi!", () => this.session.sendOnly("wastelandGetAward"));
  }
  private art(kind: number, isWet: boolean): HTMLImageElement { return picture(drawing(kind === EMPTY ? "back" : `${isWet ? "picc" : "pic"}${kind}`)); }
  private field({ cells }: Pipes, kind = ""): HTMLElement {
    return at(make("div", kind, ...cells.map((cell, index) => {
      const button = at(make("button", "fair-pipe", this.art(cell.kind, cell.isWet)), (index % PIPES_ACROSS) * PIPE, Math.floor(index / PIPES_ACROSS) * PIPE, PIPE, PIPE);
      Object.assign(button, { type: "button", ariaLabel: `${cell.kind === EMPTY ? "Ô trống" : "Ống nước"} ${index + 1}` });
      button.addEventListener("click", () => this.lay(index));
      return button;
    })), PIPES_LEFT, PIPES_TOP, PIPE * PIPES_ACROSS, PIPE * PIPES_ACROSS);
  }
  protected inside(): readonly Node[] | undefined {
    const { game } = this;
    if (!game) return undefined;
    const covered = game.cells.filter(({ isWet }) => isWet).length;
    return [at(make("div", "well"), 10, 38, 680, 446), at(picture(photo("pipesCover")), 18, 46, 265, 290), at(make("div", "well"), 18, 338, 265, 130), told(this.data.rules.pipes, [23, 343, 255, 115]), at(picture(photo("pipes")), 287, 48, 420, 425),
      at(picture(photo(covered > 0 ? "tapWet" : "tapDry")), 292, 59, 187, 103), press("Nhận thưởng", [365, 66, 80, 23], "plain", () => this.take()), at(game.isOpen ? this.art(game.next, false) : picture(drawing("back")), 615, 101, PIPE, PIPE), this.field(game), ...(this.water ? [this.water] : []),
      line("20 vàng/lần", [605, 196, 80, 20], NUMBERS), line(`${covered}/${game.cells.length}`, [605, 271, 80, 20], NUMBERS), line(String(game.score), [605, 339, 80, 20], NUMBERS),
      box("Hủy chỉ thị", [604, 384, 82, 20], this.isQuiet, () => { this.isQuiet = !this.isQuiet; this.draw(); })];
  }
}

export class GemsGame extends FairGame {
  private game: Round | undefined;
  private isOpen = false;
  private readonly board: GemBoard;
  constructor(session: Session, ui: HTMLElement, tell: (words: string) => void) {
    super("Thuật Sĩ Giả Kim", { width: 700, height: 500 }, session, ui, tell);
    this.board = new GemBoard(() => this.mayMove(), (one, two) => this.session.sendOnly("diabetesMoveBox", one, two), ALCHEMIST);
    this.hear("onDiabetesGetData", (news) => { const { flag, data } = dict(news ?? null); this.isOpen = flag === true; this.keep(data); if (!this.isOpen) this.notice(PLAYED); });
    this.hear("onDiabetesMoveBox", (news) => {
      const bursts = burstsOf(dict(news ?? null).steps);
      const before = this.game;
      if (!before || bursts.length === 0) return;
      const last = bursts.at(-1)!;
      this.game = { ...before, left: before.left - 1 };
      void this.board.play(bursts, (score) => { this.game = { board: last.board, score, left: before.left - 1 }; this.draw(); });
    });
    this.hear("onDiabetesGetAward", () => { this.isOpen = false; this.draw(); });
  }
  protected begin(): void { this.session.sendOnly("summerGameDiabetes"); }
  private keep(data: Value | undefined): void { this.game = roundOf(data, ALCHEMIST); this.board.show(this.game?.board ?? []); this.draw(); }
  private mayMove(): boolean {
    if (!this.isOpen) this.tell(OVER);
    else if (!this.game?.left) this.tell(NO_MOVES);
    else return true;
    return false;
  }
  private take(): void {
    if (!this.isOpen) return this.tell(OVER);
    if (this.game?.left) return this.tell("Vẫn còn lượt di chuyển!");
    this.session.sendOnly("diaBetesGetAward");
  }
  private mix(): void {
    if (this.mayMove()) this.sure("Mỗi lần làm mới sẽ mất 1 lần di chuyển, xác nhận làm mới?", () => this.ask(async () => this.keep(dict(await this.session.askUnless(NOTE, "diabetesRefresh")).data)));
  }
  private more(): void {
    if (!this.isOpen) return this.tell(OVER);
    this.sure("Xác nhận dùng 10 Vàng để tăng 1 lượt đi？", () => this.ask(async () => { const { num } = dict(await this.session.askUnless(NOTE, "diabetesBuy")); if (this.game) this.game = { ...this.game, left: Number(num) || this.game.left }; }));
  }
  protected inside(): readonly Node[] | undefined {
    const { game } = this;
    if (!game) return undefined;
    return [at(make("div", "well"), 10, 38, 680, 446), at(picture(photo("gemsCover")), 18, 46, 320, 290), at(make("div", "well"), 18, 338, 320, 130), told(this.data.rules.gems, [23, 343, 310, 115]), at(make("div", "well"), 344, 46, 336, 422), at(make("div", "fair-gems"), 346, 48, 330, 415),
      line("Số lần di chuyển：", [358, 69, 124, 20], { size: 14 }), line(String(game.left), [484, 70, 23, 20], { bold: true }), adder("Thêm lượt đi", 507, 70, () => this.more()), line("Điểm hôm nay：", [529, 70, 75, 20], { bold: true, color: CYAN }), line(String(game.score), [604, 70, 33, 20], { bold: true, color: CYAN }), press("Nhận", [637, 61, 38, 23], "plain", () => this.take()), at(this.board.view, 362, 95),
      line("Nhân đôi điểm", [385, 412, 88, 20], { size: 14 }), line("Phá các ô xung quanh", [502, 412, 110, 20], { size: 14 }), press("Làm mới", [614, 408, 56, 23], "plain", () => this.mix())];
  }
}
