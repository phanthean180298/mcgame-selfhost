/** The board of gems: one drags a gem onto its neighbour, or presses both one after the other. */
import "./gemBoard.css";
import { ACROSS, areBeside, falls, FIRST, isLined, ROWS, swapped, type Board, type Burst, type Gem } from "../game/gems.ts";
import { make } from "./dom.ts";

const [CELL, SWAP, BURST, FALL] = [50, 160, 260, 280];
const COLOURS = ["vàng", "xanh dương", "xanh lá", "tím", "đỏ"];
const rest = (time: number): Promise<void> => new Promise((done) => { setTimeout(done, time); });

export class GemBoard {
  readonly view = make("div", "gem-board");
  private board: Board = [];
  private cells = new Map<number, HTMLElement>();
  private held: number | undefined;
  private isBusy = false;

  /** `swap` is asked only for moves that line up three. */
  constructor(private readonly mayMove: () => boolean, private readonly swap: (one: number, two: number) => void) {
    this.view.addEventListener("pointerdown", (event) => { event.preventDefault(); this.press(this.cellAt(event)); });
    this.view.addEventListener("pointermove", (event) => { if (event.buttons > 0) this.reach(this.cellAt(event)); });
  }
  show(board: Board): void {
    this.hold(undefined);
    [this.board, this.isBusy] = [board, false];
    this.draw();
  }
  /** What came of a move: each burst with the gems that fall in after it. */
  async play(bursts: readonly Burst[], scored: (score: number) => void): Promise<void> {
    this.isBusy = true;
    for (const { board, score, removed } of bursts) {
      for (const at of removed) this.cells.get(at)?.classList.add("burst");
      scored(score);
      await rest(BURST);
      const moving = falls(removed);
      const cells = new Map([...this.cells].filter(([at]) => !removed.includes(at)));
      const moved = new Map(moving.map(([from, to]) => [to, cells.get(from)!] as const));
      for (const [to, cell] of moved) this.stand(cell, to);
      await rest(FALL);
      this.board = board;
      this.draw();
    }
    this.isBusy = false;
  }
  private cellAt(event: PointerEvent): number | undefined {
    const { left, top, width, height } = this.view.getBoundingClientRect();
    const column = Math.floor(((event.clientX - left) / width) * ACROSS);
    const row = Math.floor(((event.clientY - top) / height) * ACROSS);
    return column >= 0 && column < ACROSS && row >= 0 && row < ACROSS ? FIRST + row * ACROSS + column : undefined;
  }
  private press(at: number | undefined): void {
    if (at === undefined || this.isBusy || this.board.length === 0) return;
    if (this.held !== undefined && areBeside(this.held, at)) return void this.move(this.held, at);
    this.hold(this.held === at ? undefined : at);
  }
  private reach(at: number | undefined): void {
    if (at !== undefined && this.held !== undefined && !this.isBusy && areBeside(this.held, at)) void this.move(this.held, at);
  }
  private hold(at: number | undefined): void {
    if (this.held !== undefined) this.cells.get(this.held)?.classList.remove("held");
    this.held = at;
    if (at !== undefined) this.cells.get(at)?.classList.add("held");
  }
  private async move(one: number, two: number): Promise<void> {
    this.hold(undefined);
    if (!this.mayMove()) return;
    this.isBusy = true;
    const [first, second] = [this.cells.get(one)!, this.cells.get(two)!];
    this.stand(first, two);
    this.stand(second, one);
    await rest(SWAP);
    const board = swapped(this.board, one, two);
    if (isLined(board, one) || isLined(board, two)) {
      this.board = board;
      this.cells = new Map([...this.cells, [one, second], [two, first]]);
      return this.swap(one, two);
    }
    this.stand(first, one);
    this.stand(second, two);
    await rest(SWAP);
    this.isBusy = false;
  }
  private stand(cell: HTMLElement, at: number): void {
    cell.style.transform = `translate(${(at % ACROSS) * CELL}px, ${(Math.floor(at / ACROSS) - ROWS + ACROSS) * CELL}px)`;
  }
  private draw(): void {
    this.cells = new Map(this.board.map((gem, at) => { const cell = this.gem(gem); this.stand(cell, at); return [at, cell]; }));
    this.view.replaceChildren(...this.cells.values());
  }
  private gem({ kind, isBomb, isTwice }: Gem): HTMLElement {
    const cell = make("span", `gem kind-${kind}`, make("i", "stone"), ...(isBomb ? [make("b", "bomb")] : isTwice ? [make("b", "twice", "x2")] : []));
    cell.title = `Khối ${COLOURS[kind] ?? ""}${isBomb ? ", đạn" : isTwice ? ", x2" : ""}`;
    return cell;
  }
}
