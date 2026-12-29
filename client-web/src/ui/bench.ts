/** What the pages of the workshop share: places for things, the list to choose from, and one task at a time. */
import { isWithin, Places, type Bonus, type Owned } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import type { Craft, GuideName, Workshop } from "../game/workshop.ts";
import { attempt, secondPassword } from "./ask.ts";
import { guideBox } from "./colouredWords.ts";
import { make } from "./dom.ts";
import { FACE } from "./face.ts";
import { button, slot } from "./frame.ts";
import { bonusWords, explain, see } from "./itemView.ts";
import { at, listUnder, tipOf } from "./original.ts";

export type Fits = (thing: Owned) => boolean;
export interface Page { readonly view: HTMLElement; draw(): void; /** The work that is chosen in the list at the left. */ readonly work?: () => string }
/** A thing that is only shown, such as what a recipe makes. */
export const sample = (equipment: boolean, template: number, color = 0, count = 1): Owned => ({ id: 0, equipment, template, place: 0, count, color, stars: 0, prefix: 0, bound: false, bonuses: [] });
const [LETTERS, SMALLEST] = [12, 7];
let pen: CanvasRenderingContext2D | null | undefined;
/** Like the original, words that are wider than their place are drawn smaller. */
function fitted(words: string, width: number): string {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return "";
  pen.font = `${LETTERS}px ${FACE}`;
  const wide = Math.max(...words.split("\n").map((line) => pen!.measureText(line).width));
  return wide > width ? `${Math.max(SMALLEST, Math.floor((LETTERS * 10 * width) / wide) / 10)}px` : "";
}
/** White words at a place of the original. */
export function label(words: string, left: number, top: number, width?: number, className = ""): HTMLElement {
  const one = at(make("p", `work-label ${className}`, words), left, top, width);
  if (width) one.style.fontSize = fitted(words, width);
  return one;
}
export const cyan = (words: string, left: number, top: number, width?: number): HTMLElement => label(words, left, top, width, "cyan");
export const numbers = (title: string, all: readonly Bonus[]): HTMLElement =>
  make("div", "work-numbers", make("b", "", title), ...all.filter(([, amount]) => amount > 0).map((one) => make("span", "", bonusWords(one))));
/** The number of the original with its two arrows. */
export function stepper(name: string, first: number, least: number, most: number, changed: () => void): { readonly view: HTMLElement; readonly value: () => number } {
  let now = first;
  const words = make("output", "", String(now));
  const press = (step: number, what: string): HTMLButtonElement => {
    const one = make("button", step > 0 ? "more" : "less");
    Object.assign(one, { type: "button", ariaLabel: `${name}: ${what}` });
    one.addEventListener("click", () => { now = Math.min(most, Math.max(least, now + step)); words.textContent = String(now); changed(); });
    return one;
  };
  const view = make("div", "stepper", words, press(1, "thêm"), press(-1, "bớt"));
  view.role = "group";
  view.ariaLabel = name;
  return { view, value: () => now };
}

export class Bench {
  busy = false;
  /** While a thing from the bag at the side looks for its place, nothing is shown. */
  private putting: { readonly thing: Owned; taken?: () => void } | undefined;
  private readonly places: { readonly hold: HTMLElement; readonly full: boolean; press(from: HTMLElement): void; readonly fits?: Fits | undefined }[] = [];
  private isWaiting = false;
  /** The places of the page have changed: the bag at the side shows what they take. */
  changed: () => void = () => undefined;
  constructor(readonly session: Session, readonly craft: Craft, readonly work: Workshop, readonly win: HTMLElement, readonly tell: (words: string) => void, private readonly redraw: () => void) {}

  /** The places that are no longer shown are forgotten. */
  forget(): void { this.places.splice(0, this.places.length, ...this.places.filter(({ hold }) => hold.isConnected)); }
  owned(id: number): Owned | undefined { return this.session.things.get(id); }
  closeTip = (): void => { tipOf(this.win, undefined); };
  tip(words: HTMLElement, from?: Element | null): void { if (!this.putting) tipOf(this.win, words, from, this.closeTip); }

  /** Whether a place for materials of this page takes such a thing. */
  takes(thing: Owned): boolean { return this.places.some(({ hold, fits }) => hold.isConnected && fits?.(thing) === true); }
  /** After the page is drawn, and only once however many places it has. */
  tellLater(): void {
    if (this.isWaiting) return;
    this.isWaiting = true;
    queueMicrotask(() => { this.isWaiting = false; this.forget(); this.changed(); });
  }

  /** A place of the original. The picture comes as soon as the item table is read. `fits` tells which materials it takes. */
  place(name: string, thing: Owned | undefined, left: number, top: number, press?: (from: HTMLElement) => void, fits?: Fits): HTMLElement {
    const hold = at(make("div", "work-place"), left, top);
    const pressed = press && ((): void => press(hold));
    if (press) { this.places.push({ hold, full: thing !== undefined, press, fits }); this.tellLater(); }
    const fill = (one: HTMLButtonElement, words: string): void => { one.ariaLabel = words; one.title = words; hold.replaceChildren(one); };
    fill(slot(undefined, pressed), `${name}: trống`);
    if (thing) see(thing).then(({ item }) => fill(slot(item, pressed), `${name}: ${item.name}`)).catch((error: unknown) => console.warn("An item could not be shown.", error));
    return hold;
  }
  /** Puts a thing from the bag at the side into the first place that takes it, the empty ones first. */
  put(thing: Owned): boolean {
    const here = this.places.filter(({ hold }) => hold.isConnected);
    const putting: { readonly thing: Owned; taken?: () => void } = { thing };
    this.putting = putting;
    try {
      for (const { hold, press } of [...here.filter(({ full }) => !full), ...here.filter(({ full }) => full)]) if (!putting.taken) press(hold);
    } finally { this.putting = undefined; }
    this.closeTip();
    putting.taken?.();
    return putting.taken !== undefined;
  }
  get isPutting(): boolean { return this.putting !== undefined; }
  show(thing: Owned, from: HTMLElement, ...buttons: readonly HTMLElement[]): void {
    if (this.putting) return;
    see(thing).then((seen) => this.tip(explain(seen, ...buttons), from)).catch((error: unknown) => console.warn("An item could not be shown.", error));
  }
  /** The things that fit, with their names. Choosing one closes the list. */
  pick(title: string, list: readonly Owned[], from: HTMLElement, choose: (thing: Owned | undefined) => void, chosen = false): void {
    if (this.putting) {
      const { thing } = this.putting;
      if (list.some(({ id }) => id === thing.id)) this.putting.taken ??= () => choose(thing);
      return;
    }
    Promise.all(list.map(see)).then((all) => {
      const lines = all.map(({ thing, item }) => {
        const line = make("button", "plate pick", slot(item), make("span", "", make("b", "", item.name), make("small", "soft", [thing.place < 300 ? "Đang mặc" : isWithin(thing.place, Places.petWorn) ? "Pet đang mặc" : "", thing.bound ? "Đã khóa" : ""].filter(Boolean).join(" · "))));
        line.type = "button";
        line.addEventListener("click", () => { this.closeTip(); choose(thing); });
        return line;
      });
      const away = chosen ? [button("Lấy ra", "plain", () => { this.closeTip(); choose(undefined); })] : [];
      listUnder(this.win, make("section", "picks", make("h3", "", title), ...(lines.length > 0 ? lines : [make("p", "soft", "Trong túi không có món nào phù hợp.")]), ...away), from, this.closeTip);
    }).catch((error: unknown) => console.warn("The items could not be listed.", error));
  }
  ask(words: string, yes: string, act: () => void): void {
    this.tip(make("section", "picks", make("p", "", words), make("div", "row", button("Thôi", "plain", this.closeTip), button(yes, "plain", () => { this.closeTip(); act(); }))));
  }
  /** For what cannot be undone the server wants the second password. */
  askSecond(words: string, yes: string, act: (second: string) => void): void {
    const word = secondPassword();
    const form = make("form", "picks", make("p", "", words), word, make("div", "row", button("Thôi", "plain", this.closeTip), Object.assign(button(yes, "plain", () => undefined), { type: "submit" })));
    form.addEventListener("submit", (event) => { event.preventDefault(); this.closeTip(); act(word.value); });
    this.tip(form);
    word.focus();
  }
  /** The help of the original stands open above the places. */
  guide(name: GuideName, left: number, top: number, width: number, height: number): HTMLElement { return guideBox(this.craft.guides[name], [left, top, width, height]); }
  /** What a work brought is shown beside what there was. The server waits for the answer. */
  offer(title: string, sides: readonly HTMLElement[], keep: (yes: boolean) => Promise<void>, done: string): void {
    const answer = (yes: boolean) => (): void => { this.closeTip(); this.run(async () => { await keep(yes); if (yes) this.tell(done); }); };
    this.tip(make("section", "picks", make("p", "", title), make("div", "work-sides", ...sides), make("div", "row", button("Không ứng dụng", "plain", answer(false)), button("Áp dụng", "plain", answer(true)))));
  }
  /** One task at a time. The buttons wait until the server has answered. */
  run(task: () => Promise<void>): void {
    if (this.busy) return;
    this.busy = true;
    this.redraw();
    void attempt(this.session, this.tell, task(), "Chưa làm được. Hãy thử lại.").finally(() => { this.busy = false; this.redraw(); });
  }
  /** A button at a place of the original. As there, it tells what is missing when it is pressed too early; only "false" shuts it. */
  action(words: string, ready: true | false | string, left: number, top: number, width: number, press: () => void, kind: "plain" | "pay" = "plain"): HTMLButtonElement {
    const one = at(button(words, kind, () => (typeof ready === "string" ? this.tell(ready) : press())), left, top, width);
    one.style.fontSize = fitted(words, width - 8);
    one.disabled = this.busy || ready === false;
    return one;
  }
  /** Some buttons of the original rest until everything lies in its place. What is missing is told as a hint. */
  resting(...[words, ready, left, top, width, press]: readonly [words: string, ready: true | string, left: number, top: number, width: number, press: () => void]): HTMLButtonElement {
    const one = this.action(words, ready === true, left, top, width, press);
    if (ready !== true) one.title = ready;
    return one;
  }
}
