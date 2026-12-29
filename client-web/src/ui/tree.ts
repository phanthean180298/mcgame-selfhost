/** The tree of the original (Tree, GeneralTree): branches that open with a press, and leaves to choose. Small words can stand at the right of each. */
import "./tree.css";
import { make } from "./dom.ts";
import { fill, type Spot } from "./exact.ts";
import type { Quality } from "./frame.ts";
import { at } from "./original.ts";

export interface Twig { readonly id: string; readonly words: string; readonly quality?: Quality; readonly color?: string; readonly note?: string; readonly kids?: readonly Twig[] }
/** Dots before the words of the first row, for each step inwards, for the scroll bar, and for the small words. */
const [FIRST, INWARDS, BAR, NOTE] = [17, 17, 16, 48];
const [SIZE, REGULAR, LEAST] = [12, 400, 9.5];

export class Tree {
  readonly element: HTMLElement;
  chosen = "";
  private readonly open = new Set<string>();
  private twigs: readonly Twig[] = [];
  private readonly width: number;
  constructor(name: string, spot: Spot, private readonly onChoose: (id: string) => void) {
    this.element = at(make("div", "tree scroll"), ...spot);
    this.element.role = "tree";
    this.element.ariaLabel = name;
    [, , this.width] = spot;
  }
  fill(twigs: readonly Twig[]): void {
    this.twigs = twigs;
    this.draw();
  }
  /** Also opens the branches around the chosen leaf. */
  choose(id: string): void {
    this.chosen = id;
    const opens = (twig: Twig): boolean => {
      if (twig.id === id) return true;
      const isInside = (twig.kids ?? []).some(opens);
      if (isInside) this.open.add(twig.id);
      return isInside;
    };
    this.twigs.forEach(opens);
    this.draw();
  }
  private draw(): void {
    const { scrollTop } = this.element;
    this.element.replaceChildren(...this.twigs.flatMap((twig) => this.rows(twig, 0)));
    this.element.scrollTop = scrollTop;
  }
  private rows(twig: Twig, depth: number): readonly HTMLElement[] {
    const { id, words, quality, color = "", note, kids } = twig;
    const name = make("span");
    const row = make("button", kids ? "branch" : "", name, ...(note ? [make("small", "", note)] : []));
    const left = FIRST + depth * INWARDS;
    fill(name, words, this.width - BAR - left - (note ? NOTE : 0), SIZE, REGULAR, LEAST);
    row.style.paddingLeft = `${left}px`;
    row.style.color = color;
    if (quality) row.dataset.quality = quality;
    const isOpen = this.open.has(id);
    Object.assign(row, { type: "button", role: "treeitem", title: words, ...(kids ? { ariaExpanded: String(isOpen) } : { ariaSelected: String(id === this.chosen) }) });
    row.addEventListener("click", () => {
      if (kids) { if (isOpen) this.open.delete(id); else this.open.add(id); }
      else { this.chosen = id; this.onChoose(id); }
      this.draw();
    });
    return [row, ...(isOpen ? (kids ?? []).flatMap((kid) => this.rows(kid, depth + 1)) : [])];
  }
}
