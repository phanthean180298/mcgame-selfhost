/** What the pages of "Hồn Khí Vương Tộc" share: the window as they see it, tabs that remember, and places in rows with pages below. */
import type { DecoData, Pile } from "../game/deco.ts";
import type { Decorating } from "../game/decoCalls.ts";
import type { Session } from "../game/session.ts";
import { pictureOf } from "./decoThings.ts";
import { dragged, takesDrops } from "./carry.ts";
import { coloured } from "./colouredWords.ts";
import { make } from "./dom.ts";
import { flourish, line, press, rule, type Look, type Spot } from "./exact.ts";
import { slot, type ButtonKind, type Item } from "./frame.ts";
import { at, pager } from "./original.ts";
import { tabRow } from "./tables.ts";

export const YELLOW = "#ffff00";
export const GAIN = "#00ffff";
export const DULL = "#999999";
export interface Host {
  readonly session: Session; readonly ui: HTMLElement; readonly calls: Decorating; readonly data: DecoData; readonly isBusy: boolean;
  tell(words: string): void;
  /** One thing at a time: every press waits for the answer of the one before. */
  act(done: () => Promise<unknown>): void;
  redraw(): void;
  /** Opens another page, and there one of its parts. */
  go(page: number, part?: number): void;
}
export interface Page { draw(host: Host): readonly HTMLElement[] }

export const drawn = (path: string, [left, top, width, height]: Spot): HTMLElement => at(Object.assign(make("img", "deco-art"), { src: pictureOf(path), alt: "" }), left, top, width, height);
export const well = ([left, top, width, height]: Spot): HTMLElement => at(make("div", "well"), left, top, width, height);
export const go = (host: Host, words: string, spot: Spot, done: () => Promise<unknown>, kind: ButtonKind = "plain"): HTMLButtonElement => Object.assign(press(words, spot, kind, () => host.act(done)), { disabled: host.isBusy });
/** One line with words of several colours: {#RRGGBB|words}. */
export function mixed(words: string, spot: Spot, look: Look = {}): HTMLElement {
  const inside = coloured(words);
  const element = line(inside.map((part) => (typeof part === "string" ? part : part.textContent)).join(""), spot, look);
  element.replaceChildren(...inside);
  return element;
}
/** Puts one in, or takes it out when it is there. */
export const toggled = (all: ReadonlySet<number>, one: number): ReadonlySet<number> => new Set(all.has(one) ? [...all].filter((other) => other !== one) : [...all, one]);
/** Yellow words between two flourishes with a line below, across a well. */
export function heading(words: string, [left, top, width]: readonly [left: number, top: number, width: number], { size = 14, wide = 140, below = 22, edge = 0 } = {}): readonly HTMLElement[] {
  return [flourish([left + (width - wide) / 2, top, wide, 16]), line(words, [left, top - 2, width, 20], { align: "center", color: YELLOW, size }), rule(left + edge, top + below, width - 2 * edge)];
}

/** Tabs that keep their choice when the page is drawn again. */
export function choices(name: string, names: readonly string[], chosen: number, choose: (index: number) => void): HTMLElement {
  const row = tabRow(name, names.map((words) => ({ name: words })), choose);
  row.querySelectorAll("button").forEach((tab, index) => { tab.ariaSelected = String(index === chosen); });
  return row;
}
/** A round place, as the runes have them. */
export function hole(item: Item | "locked" | undefined, [left, top, size]: readonly [left: number, top: number, size: number], done?: () => void): HTMLButtonElement {
  const place = slot(item, done);
  place.classList.add("hole");
  return at(place, left, top, size, size);
}
/** Runes are lifted like things. Their numbers stand far above those of the places for things, and below those of pets. */
const [BAG_LIFT, HOLE_LIFT, LIFTS] = [1e10, 2e10, 1e9];
const lifter = (first: number): { of(at: number): number; at(lifted: number): number | undefined } => ({ of: (at) => first + at, at: (lifted) => (lifted >= first && lifted < first + LIFTS ? lifted - first : undefined) });
export const [fromBag, fromHole] = [lifter(BAG_LIFT), lifter(HOLE_LIFT)];
export interface Grid { readonly columns: number; readonly rows: number; readonly across: number; readonly down: number; readonly size: number; readonly isRound?: boolean }
export interface InPlaces { readonly press?: (pile: Pile) => void; readonly chosen?: ReadonlySet<number>; /** What lies here can be dragged away. */ readonly isLifted?: boolean; /** Something was put down on one of the places. */ readonly takes?: (lifted: number) => void }
/** Places in rows with pages below. A pressed place answers with its pile. */
export class Places {
  private page = 0;
  constructor(private readonly grid: Grid) {}
  /** What lies on the page that shows. */
  shown(piles: readonly Pile[]): readonly Pile[] {
    const size = this.grid.columns * this.grid.rows;
    return piles.slice(this.page * size, (this.page + 1) * size);
  }
  draw(host: Host, left: number, top: number, turner: Spot, piles: readonly Pile[], itemOf: (pile: Pile) => Item | undefined, { press, chosen, isLifted = false, takes }: InPlaces = {}): readonly HTMLElement[] {
    const { columns, rows, across, down, size, isRound = false } = this.grid;
    const pages = Math.max(1, Math.ceil(piles.length / (columns * rows)));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    const turn = pager((by) => { this.page += by; host.redraw(); });
    turn.show(this.page, pages);
    const here = this.shown(piles);
    return [...Array.from({ length: columns * rows }, (_, index) => {
      const pile = here[index];
      const item = pile && itemOf(pile);
      const done = pile && press ? () => press(pile) : undefined;
      const [x, y] = [left + (index % columns) * across, top + Math.floor(index / columns) * down];
      const place = isRound ? hole(item, [x, y, size], done) : at(slot(item, done), x, y, size, size);
      if (pile && chosen) place.ariaPressed = String(chosen.has(pile.at));
      if (pile && isLifted) dragged(place, fromBag.of(pile.at));
      if (takes) takesDrops(place, takes);
      return place;
    }), at(turn.view, ...turner)];
  }
}
