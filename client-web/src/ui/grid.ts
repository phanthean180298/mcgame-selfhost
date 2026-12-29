/** The table of the original (DataGrid): gold heads in a dark strip over rows of 20 dots. A press chooses a row, a second press on it or the right button tells what can be done with it, and a press on a head sorts. */
import "./grid.css";
import { make } from "./dom.ts";
import { fill, type Spot } from "./exact.ts";
import { at } from "./original.ts";

export interface GridRow { readonly id: string; readonly cells: readonly (string | HTMLElement)[]; readonly open?: (x: number, y: number) => void; readonly color?: string }
export type Head = readonly [name: string, width: number];
/** Two presses in this time are one double press. */
const TWICE = 400;
/** The empty rim at the left of each word. */
const INDENT = 6;
/** Words of a row are cut rather than drawn smaller than this. The whole of them is told when the mouse rests on them. */
const [SIZE, LEAST, REGULAR] = [12, 9.5, 400];
/** The ranks of two battles have large words. */
const [LARGE, BOLD] = [16, 700];

export class Grid {
  readonly element: HTMLElement;
  chosen = "";
  private rows: readonly GridRow[] = [];
  private sorted: { readonly column: number; readonly isDown: boolean } | undefined;
  private pressed = { id: "", time: 0 };
  private readonly body = make("div", "grid-body scroll");
  constructor(name: string, spot: Spot, private readonly heads: readonly Head[], private readonly onChoose: () => void = () => undefined, private readonly isLarge = false) {
    const strip = make("div", "grid-heads", ...heads.map(([words, width], column) => {
      const head = make("button");
      head.type = "button";
      head.style.width = `${width}px`;
      fill(head, words, width - INDENT, ...(isLarge ? [LARGE, BOLD] as const : []));
      head.addEventListener("click", () => { this.sorted = { column, isDown: this.sorted?.column === column && !this.sorted.isDown }; this.draw(); });
      return head;
    }));
    /** A list has one column without a name. */
    const isList = heads.length === 1 && heads[0]![0] === "";
    this.element = at(make("div", `grid${isList ? " bare" : ""}${isLarge ? " large" : ""}`, ...(isList ? [] : [strip]), this.body), ...spot);
    this.element.role = "grid";
    this.element.ariaLabel = name;
  }
  fill(rows: readonly GridRow[]): void {
    this.rows = rows;
    if (!rows.some(({ id }) => id === this.chosen)) this.chosen = "";
    this.draw();
  }
  private inOrder(): readonly GridRow[] {
    const { rows, sorted } = this;
    if (!sorted) return rows;
    const wordsAt = ({ cells }: GridRow): string => { const cell = cells[sorted.column] ?? ""; return typeof cell === "string" ? cell : cell.textContent; };
    return [...rows].sort((one, two) => wordsAt(one).localeCompare(wordsAt(two), "vi", { numeric: true }) * (sorted.isDown ? -1 : 1));
  }
  private draw(): void {
    const { scrollTop } = this.body;
    this.body.replaceChildren(...this.inOrder().map((row) => this.line(row)));
    this.body.scrollTop = scrollTop;
  }
  private line(row: GridRow): HTMLElement {
    const line = make("div", "grid-row", ...row.cells.map((cell, column) => {
      const width = this.heads[column]![1];
      const place = typeof cell === "string" ? make("span") : make("span", "", cell);
      place.style.width = `${width}px`;
      const [element, words] = typeof cell === "string" ? [place, cell] : [cell, cell.childElementCount === 0 ? cell.textContent : ""];
      if (words) fill(element, words, width - INDENT, this.isLarge ? LARGE : SIZE, this.isLarge ? BOLD : REGULAR, LEAST);
      if (parseFloat(element.style.fontSize) <= LEAST) element.title = words;
      return place;
    }));
    line.role = "row";
    line.style.color = row.color ?? "";
    line.tabIndex = 0;
    line.ariaSelected = String(row.id === this.chosen);
    const open = (x: number, y: number): void => { this.choose(row.id); row.open?.(x, y); };
    line.addEventListener("click", ({ clientX, clientY, timeStamp }) => {
      const isTwice = this.pressed.id === row.id && timeStamp - this.pressed.time < TWICE;
      this.pressed = { id: isTwice ? "" : row.id, time: timeStamp };
      if (isTwice) open(clientX, clientY);
      else this.choose(row.id);
    });
    line.addEventListener("contextmenu", (event) => { event.preventDefault(); open(event.clientX, event.clientY); });
    line.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      const { left, bottom } = line.getBoundingClientRect();
      if (event.key === "Enter") open(left + INDENT, bottom);
      else this.choose(row.id);
    });
    return line;
  }
  private choose(id: string): void {
    this.chosen = id;
    [...this.body.children].forEach((line, index) => { line.ariaSelected = String(this.inOrder()[index]?.id === id); });
    this.onChoose();
  }
}
