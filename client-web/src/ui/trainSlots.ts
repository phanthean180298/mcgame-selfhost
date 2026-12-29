/** Places for pets and things in the windows that train pets. A press shows what may lie there; what lies there can be taken back out. */
import "./trainSlots.css";
import { idOf, type Pet } from "../game/pets.ts";
import { isLocked } from "../game/petTraining.ts";
import { askBox } from "./ask.ts";
import { make } from "./dom.ts";
import { button, slot } from "./frame.ts";
import { hint } from "./hover.ts";
import type { Seen } from "./itemView.ts";
import { at, listUnder, tipOf } from "./original.ts";
import { petItem, petLine } from "./petPick.ts";
import { petTip } from "./tips.ts";

/** The list of what fits, right under the pressed place of a window. */
export class Desk {
  constructor(private readonly box: () => HTMLElement | undefined) {}
  list(words: HTMLElement, chosen: HTMLElement): void { const box = this.box(); if (box) listUnder(box, words, chosen, () => this.away()); }
  away(): void { const box = this.box(); if (box) tipOf(box, undefined); }
}
export interface PetPlace { readonly head: string; readonly left: number; readonly top: number; readonly pet: Pet | undefined; readonly pets: () => readonly Pet[]; readonly none: string; readonly put: (id: number) => void }
export interface ThingPlace { readonly head: string; readonly left: number; readonly top: number; readonly on: Seen | undefined; readonly things: () => readonly Seen[]; readonly none: string; readonly put: (one: Seen | undefined) => void }

const listOf = (head: string, takeOut: (() => void) | undefined, all: readonly HTMLElement[], none: string): HTMLElement =>
  make("div", "choices-of train-pick", make("h3", "", head), ...(takeOut ? [make("div", "row", button("Bỏ chọn", "plain", takeOut))] : []), ...(all.length > 0 ? all : [make("p", "soft", none)]));

export function petSlot(desk: Desk, { head, left, top, pet, pets, none, put }: PetPlace): HTMLElement {
  const choose = (id: number) => (): void => { desk.away(); put(id); };
  const press = slot(pet && petItem(pet), () => desk.list(listOf(head, pet && choose(0), pets().map((one) => petLine(one, idOf(one) === (pet && idOf(pet)), choose(idOf(one)))), none), press));
  if (pet) hint(press, () => petTip(pet)); else press.ariaLabel = `${head}: trống`;
  return at(press, left, top);
}
function thingLine({ item, thing }: Seen, press: () => void): HTMLElement {
  const line = make("button", "plate thing", Object.assign(make("img"), { src: item.picture, alt: "", width: 32, height: 32 }), `${item.name} x${thing.count}${thing.bound ? " (khóa)" : ""}`);
  line.type = "button";
  line.addEventListener("click", press);
  return line;
}
export function thingSlot(desk: Desk, { head, left, top, on, things, none, put }: ThingPlace): HTMLElement {
  const choose = (one: Seen | undefined) => (): void => { desk.away(); put(one); };
  const press = slot(on?.item, () => desk.list(listOf(head, on && choose(undefined), things().map((one) => thingLine(one, choose(one))), none), press));
  if (!on) press.ariaLabel = `${head}: trống`;
  return at(press, left, top);
}
/** Asks only where something locked would lock the pet that stays. */
export function lockedFirst({ ui }: { readonly ui: HTMLElement }, words: string, all: readonly Pet[], act: () => void): void {
  if (all.some(isLocked)) askBox(ui, "", words, "Đồng ý", act); else act();
}
