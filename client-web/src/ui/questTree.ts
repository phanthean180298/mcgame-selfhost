/** The lists at the left of the quest window: kinds of quests that open one at a time, or a plain list. */
import type { Group, Leaf } from "../game/questBook.ts";
import { make } from "./dom.ts";
import { fill } from "./exact.ts";

/** The room for the name of a kind. */
const BRANCH = 130;

const line = (words: string, colour: number | undefined, state: number | undefined, isChosen: boolean, press: () => void): HTMLButtonElement => {
  const name = make("span", "", words);
  if (state === undefined) fill(name, words, BRANCH);
  if (colour !== undefined) name.dataset.colour = String(colour);
  const row = make("button", "twig", ...(state === undefined ? [] : [make("i", `quest-state s${state}`)]), name);
  row.type = "button";
  row.ariaCurrent = String(isChosen);
  row.addEventListener("click", press);
  return row;
};
export class QuestTree {
  readonly view = make("nav", "quest-tree scroll");
  chosen = 0;
  private open = 0;
  private groups: readonly Group[] = [];

  constructor(name: string, private readonly pick: (leaf: Leaf | undefined) => void) { this.view.ariaLabel = name; }
  /** Keeps what was open and chosen as long as it is still there. */
  show(groups: readonly Group[]): void {
    this.groups = groups;
    if (!this.leaf) this.chosen = 0;
    this.draw();
    this.pick(this.leaf);
  }
  get leaf(): Leaf | undefined { return this.groups.flatMap(({ leaves }) => leaves).find(({ id }) => id === this.chosen); }

  private draw(): void {
    this.view.replaceChildren(...this.groups.flatMap(({ type, name, leaves }) => {
      const isOpen = type === this.open;
      const head = line(name, undefined, undefined, false, () => { this.open = isOpen ? 0 : type; this.chosen = 0; this.draw(); this.pick(undefined); });
      head.classList.add("branch");
      head.ariaExpanded = String(isOpen);
      return [head, ...(isOpen ? leaves.map((leaf) => line(leaf.name, leaf.color, leaf.state, leaf.id === this.chosen, () => { this.chosen = leaf.id; this.draw(); this.pick(leaf); })) : [])];
    }));
  }
}
/** The rounds stand in one list without kinds. */
export function roundLines(all: readonly Leaf[], chosen: number, pick: (id: number) => void): readonly HTMLElement[] {
  return all.map(({ id, name, state }) => line(name, undefined, state, id === chosen, () => pick(id)));
}
