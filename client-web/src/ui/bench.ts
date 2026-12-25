/** What the pages of the workshop share: places for things, the list to choose from, and one task at a time. */
import type { Bonus, Owned } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import type { Craft, GuideName, Workshop } from "../game/workshop.ts";
import { attempt, secondPassword } from "./ask.ts";
import { make } from "./dom.ts";
import { button, slot } from "./frame.ts";
import { bonusWords, explain, flowing, see } from "./itemView.ts";
import { at, tipOf } from "./original.ts";

export interface Page { readonly view: HTMLElement; draw(): void }
/** A thing that is only shown, such as what a recipe makes. */
export const sample = (equipment: boolean, template: number, color = 0, count = 1): Owned => ({ id: 0, equipment, template, place: 0, count, color, stars: 0, prefix: 0, bound: false, bonuses: [] });
export const label = (words: string, left: number, top: number, width?: number): HTMLElement => at(make("p", "work-label", words), left, top, width);
export const note = (left: number, top: number, width: number): HTMLElement => at(make("p", "work-note"), left, top, width);
export const numbers = (title: string, all: readonly Bonus[], left: number, top: number): HTMLElement =>
  at(make("div", "work-note work-numbers", make("b", "", title), ...all.filter(([, amount]) => amount > 0).map((one) => make("span", "", bonusWords(one)))), left, top, 116);

/** A number with a button at each side. */
export function stepper(name: string, first: number, least: number, most: number, changed: () => void): { readonly view: HTMLElement; readonly value: () => number } {
  let now = first;
  const words = make("output", "", String(now));
  const press = (sign: string, step: number, what: string): HTMLButtonElement => {
    const one = make("button", "", sign);
    Object.assign(one, { type: "button", ariaLabel: `${name}: ${what}` });
    one.addEventListener("click", () => { now = Math.min(most, Math.max(least, now + step)); words.textContent = String(now); changed(); });
    return one;
  };
  const view = make("div", "stepper", press("−", -1, "bớt"), words, press("+", 1, "thêm"));
  view.role = "group";
  view.ariaLabel = name;
  return { view, value: () => now };
}

export class Bench {
  busy = false;
  constructor(readonly session: Session, readonly craft: Craft, readonly work: Workshop, readonly win: HTMLElement, readonly tell: (words: string) => void, private readonly redraw: () => void) {}

  owned(id: number): Owned | undefined { return this.session.things.get(id); }
  closeTip = (): void => { tipOf(this.win, undefined); };
  tip(words: HTMLElement, from?: Element | null): void { tipOf(this.win, words, from, this.closeTip); }

  /** A place of the original. The picture comes as soon as the item table is read. */
  place(name: string, thing: Owned | undefined, left: number, top: number, press?: (from: HTMLElement) => void): HTMLElement {
    const hold = at(make("div", "work-place"), left, top);
    const pressed = press && ((): void => press(hold));
    const fill = (one: HTMLButtonElement, words: string): void => { one.ariaLabel = words; one.title = words; hold.replaceChildren(one); };
    fill(slot(undefined, pressed), `${name}: trống`);
    if (thing) see(thing).then(({ item }) => fill(slot(item, pressed), `${name}: ${item.name}`)).catch((error: unknown) => console.warn("An item could not be shown.", error));
    return hold;
  }
  show(thing: Owned, from: HTMLElement, ...buttons: readonly HTMLElement[]): void {
    see(thing).then((seen) => this.tip(explain(seen, ...buttons), from)).catch((error: unknown) => console.warn("An item could not be shown.", error));
  }
  /** The things that fit, with their names. Choosing one closes the list. */
  pick(title: string, list: readonly Owned[], from: HTMLElement, choose: (thing: Owned | undefined) => void, chosen = false): void {
    Promise.all(list.map(see)).then((all) => {
      const lines = all.map(({ thing, item }) => {
        const line = make("button", "plate pick", slot(item), make("span", "", make("b", "", item.name), make("small", "soft", [thing.place < 300 ? "Đang mặc" : "", thing.bound ? "Đã khóa" : ""].filter(Boolean).join(" · "))));
        line.type = "button";
        line.addEventListener("click", () => { this.closeTip(); choose(thing); });
        return line;
      });
      const away = chosen ? [button("Lấy ra", "plain", () => { this.closeTip(); choose(undefined); })] : [];
      this.tip(make("section", "picks", make("h3", "", title), ...(lines.length > 0 ? lines : [make("p", "soft", "Trong túi không có món nào phù hợp.")]), ...away), from);
    }).catch((error: unknown) => console.warn("The items could not be listed.", error));
  }
  ask(words: string, yes: string, act: () => void): void {
    this.tip(make("section", "picks", make("p", "", words), make("div", "row", button("Thôi", "plain", this.closeTip), button(yes, "main", () => { this.closeTip(); act(); }))));
  }
  /** For what cannot be undone the server wants the second password. */
  askSecond(words: string, yes: string, act: (second: string) => void): void {
    const word = secondPassword();
    const form = make("form", "picks", make("p", "", words), word, make("div", "row", button("Thôi", "plain", this.closeTip), Object.assign(button(yes, "main", () => undefined), { type: "submit" })));
    form.addEventListener("submit", (event) => { event.preventDefault(); this.closeTip(); act(word.value); });
    this.tip(form);
    word.focus();
  }
  guide(name: GuideName, left: number, top: number): HTMLButtonElement {
    return at(button("Hướng dẫn", "pay", () => this.tip(make("section", "picks", make("h3", "", "Hướng dẫn"), make("p", "soft", flowing(this.craft.guides[name]))))), left, top, 82);
  }
  /** One task at a time. The buttons wait until the server has answered. */
  run(task: () => Promise<void>): void {
    if (this.busy) return;
    this.busy = true;
    this.redraw();
    void attempt(this.session, this.tell, task(), "Chưa làm được. Hãy thử lại.").finally(() => { this.busy = false; this.redraw(); });
  }
  action(words: string, kind: "plain" | "main", ready: boolean, press: () => void): HTMLButtonElement {
    const one = button(words, kind, press);
    one.disabled = this.busy || !ready;
    return one;
  }
}
