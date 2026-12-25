/** The board of gems: one drags a gem onto its neighbour, or presses both one after the other. */
import "./gemBoard.css";
import { areBeside, CONTEST, falls, firstOf, isLined, swapped, type Board, type Burst, type Gem } from "../game/gems.ts";
import { make } from "./dom.ts";

const [CELL, SWAP, BURST, FALL] = [50, 160, 260, 280];
const COLOURS = [["yellow", "vàng"], ["blue", "xanh dương"], ["green", "xanh lá"], ["zi", "tím"], ["red", "đỏ"]] as const;
const [FRAMES, FRAME, BLAST] = [17, 40, 400];
const art = (name: string): string => `/art/fair/${name}.svg`;
const rest = (time: number): Promise<void> => new Promise((done) => { setTimeout(done, time); });

export class GemBoard {
  readonly view = make("div", "gem-board");
  private board: Board = [];
  private cells = new Map<number, HTMLElement>();
  private held: number | undefined;
  private isBusy = false;

  /** `swap` is asked only for moves that line up three. */
  constructor(private readonly mayMove: () => boolean, private readonly swap: (one: number, two: number) => void, private readonly field = CONTEST) {
    const { across, rows, hidden } = field;
    Object.assign(this.view.style, { width: `${across * CELL}px`, height: `${(rows - hidden) * CELL}px` });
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
      for (const at of removed) { this.cells.get(at)?.classList.add("burst"); this.blast(at); }
      scored(score);
      await rest(BURST);
      const moving = falls(removed, this.field);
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
    const { across, rows, hidden } = this.field;
    const column = Math.floor(((event.clientX - left) / width) * across);
    const row = Math.floor(((event.clientY - top) / height) * (rows - hidden));
    return column >= 0 && column < across && row >= 0 && row < rows - hidden ? firstOf(this.field) + row * across + column : undefined;
  }
  private press(at: number | undefined): void {
    if (at === undefined || this.isBusy || this.board.length === 0) return;
    if (this.held !== undefined && areBeside(this.held, at, this.field)) return void this.move(this.held, at);
    this.hold(this.held === at ? undefined : at);
  }
  private reach(at: number | undefined): void {
    if (at !== undefined && this.held !== undefined && !this.isBusy && areBeside(this.held, at, this.field)) void this.move(this.held, at);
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
    if (isLined(board, one, this.field) || isLined(board, two, this.field)) {
      this.board = board;
      this.cells = new Map([...this.cells, [one, second], [two, first]]);
      return this.swap(one, two);
    }
    this.stand(first, one);
    this.stand(second, two);
    await rest(SWAP);
    this.isBusy = false;
  }
  private spot(at: number): readonly [left: number, top: number] {
    const { across, hidden } = this.field;
    return [(at % across) * CELL, (Math.floor(at / across) - hidden) * CELL];
  }
  private stand(cell: HTMLElement, at: number): void {
    const [left, top] = this.spot(at);
    cell.style.transform = `translate(${left}px, ${top}px)`;
  }
  private draw(): void {
    this.cells = new Map(this.board.map((gem, at) => { const cell = this.gem(gem); this.stand(cell, at); return [at, cell]; }));
    this.view.replaceChildren(...this.cells.values(), ...this.view.querySelectorAll(".blast"));
  }
  /** The explosion of the original, over the place of a gem that bursts. */
  private blast(at: number): void {
    if (at < firstOf(this.field)) return;
    const [left, top] = this.spot(at);
    const fire = Object.assign(make("img", "blast"), { src: art("bomb_eff-1"), alt: "" });
    Object.assign(fire.style, { left: `${left + (CELL - BLAST) / 2}px`, top: `${top + (CELL - BLAST) / 2}px` });
    this.view.append(fire);
    let frame = 1;
    const timer = setInterval(() => {
      frame += 1;
      if (frame > FRAMES) { clearInterval(timer); fire.remove(); } else fire.src = art(`bomb_eff-${frame}`);
    }, FRAME);
  }
  private gem({ kind, isBomb, isTwice }: Gem): HTMLElement {
    const [colour, words] = COLOURS[kind] ?? COLOURS[0];
    const cell = make("span", "gem", Object.assign(make("img", "stone"), { src: art(colour), alt: "", draggable: false }), ...(isBomb || isTwice ? [Object.assign(make("img", "mark"), { src: art(isBomb ? "bomb" : "num2"), alt: "" })] : []));
    cell.title = `Khối ${words}${isBomb ? ", đạn" : isTwice ? ", x2" : ""}`;
    return cell;
  }
}
