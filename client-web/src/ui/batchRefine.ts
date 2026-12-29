/** "Tẩy luyện hàng loạt", the window of the original for ten tries at once. Only one of the ten results can be kept. */
import "./batchRefine.css";
import type { Owned } from "../game/items.ts";
import { BATCH, LINES, lockAt, refineStones, type Lines, type MagicWorkshop } from "../game/workshopMagic.ts";
import { askBox } from "./ask.ts";
import type { Bench } from "./bench.ts";
import { make } from "./dom.ts";
import { box as tickBox, fill, line, press } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { AUTO_BUY, AUTO_BUY_TIP, DROPS_ONE, NO_STONES, ONE_OPEN, refinedLine, SURE_KEEP } from "./refineLines.ts";

const SIZE = { width: 450, height: 360 };
const COLUMNS = [65, 183, 301];
const [COLUMN, ROW] = [118, 20];
const NONE = -1;
/** The line of a weapon, small enough for its column. */
function lineIn(one: NonNullable<Lines[number]>): HTMLElement {
  const words = refinedLine(one);
  fill(words, words.textContent ?? "", COLUMN - 3);
  return words;
}
const OPEN = Array.from({ length: LINES }, () => false);

export class BatchRefine {
  private box: HTMLElement | undefined;
  private readonly inside = make("div", "batch-refine");
  private weapon: Owned | undefined;
  private now: Lines = [];
  private results: readonly Lines[] = [];
  private locks: readonly boolean[] = OPEN;
  private chosen = NONE;
  private buys = false;
  private isBusy = false;
  private ui: HTMLElement = document.body;

  constructor(private readonly bench: Bench, private readonly magic: MagicWorkshop, private readonly stones: () => number, private readonly single: { pending(): boolean; drop(): void; kept(weapon: number, lines: Lines): void }) {}
  /** Results that wait for a choice. */
  pending(weapon: number): boolean { return this.weapon?.id === weapon && this.results.length > 0; }
  drop(): void { [this.results, this.chosen] = [[], NONE]; if (this.box) this.draw(); }

  show(weapon: Owned, now: Lines): void {
    if (this.weapon?.id !== weapon.id) [this.results, this.locks, this.chosen] = [[], OPEN, NONE];
    [this.weapon, this.now] = [weapon, now];
    this.box ??= originalWindow("Tẩy luyện hàng loạt", SIZE, () => this.close(), this.inside);
    this.ui = this.bench.win.parentElement ?? this.ui;
    showWindow(this.ui, this.box);
    this.draw();
  }
  close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
  private draw(): void {
    const lock = (index: number): void => { const next = lockAt(this.now, this.locks, index); if (!next) return this.bench.tell(ONE_OPEN); this.locks = next; this.draw(); };
    const olds = this.now.flatMap((old, index) => (old ? [tickBox("Khóa", [COLUMNS[index]!, 54, 60, 18], this.locks[index]!, () => lock(index)), at(lineIn(old), COLUMNS[index]!, 75, COLUMN, 18)] : []));
    const rows = this.results.flatMap((lines, row) => [
      Object.assign(tickBox("", [15, 5 + row * ROW, 18, 18], row === this.chosen, () => { this.chosen = row === this.chosen ? NONE : row; this.draw(); }), { ariaLabel: `Chọn kết quả ${row + 1}` }),
      ...lines.flatMap((one, index) => { const shown = one ?? this.now[index]; return shown ? [at(lineIn(shown), 47 + index * COLUMN, 5 + row * ROW, COLUMN, 18)] : []; })]);
    const need = refineStones(this.now, this.locks) * BATCH;
    const buy = tickBox(AUTO_BUY, [35, 323, 200, 18], this.buys, () => { this.buys = !this.buys; this.draw(); });
    buy.title = AUTO_BUY_TIP;
    this.inside.replaceChildren(
      this.bench.place("Thần khí phụ", this.weapon, 20, 35), line("Th.Tính Gốc", [20, 75, 45, 18]), ...olds, ...(rows.length > 0 ? [at(make("div", "well", ...rows), 20, 90, 410, 210)] : []),
      line(`Đá Tẩy Luyện:${this.stones()}`, [55, 300, 130, 18]), line(`Cần ${need} Đá Tẩy Luyện`, [233, 300, 150, 18], { align: "right" }), buy,
      Object.assign(press("Lưu", [250, 322, 45, 23], "plain", () => this.keep()), { disabled: this.isBusy }), Object.assign(press("Tẩy H.Loạt", [310, 322, 65, 23], "plain", () => this.roll(need)), { disabled: this.isBusy }));
  }
  private run(task: () => Promise<void>): void {
    this.isBusy = true;
    this.draw();
    this.bench.run(() => task().finally(() => { this.isBusy = false; this.draw(); }));
  }
  private roll(need: number): void {
    if (need === 0) return this.bench.tell("Không có thuộc tính để tẩy luyện");
    if (this.stones() < need && !this.buys) return this.bench.tell(NO_STONES);
    const { weapon } = this;
    if (!weapon || this.isBusy || this.bench.busy) return;
    const go = (): void => this.run(async () => {
      const all = await this.magic.refineMany(weapon.id, this.locks.map((lock, index) => lock || !this.now[index]), this.buys);
      [this.results, this.chosen] = [all, NONE];
      this.single.drop();
    });
    if (this.single.pending()) askBox(this.ui, "", DROPS_ONE, go);
    else go();
  }
  private keep(): void {
    const [{ weapon }, lines] = [this, this.results[this.chosen]];
    if (!weapon || !lines) return this.bench.tell("Chọn thuộc tính cần lưu");
    const option = this.chosen;
    askBox(this.ui, "", SURE_KEEP, () => this.run(async () => {
      await this.magic.keepLines(option);
      this.now = this.now.map((old, index) => lines[index] ?? old);
      [this.results, this.chosen] = [[], NONE];
      this.single.kept(weapon.id, this.now);
    }));
  }
}
