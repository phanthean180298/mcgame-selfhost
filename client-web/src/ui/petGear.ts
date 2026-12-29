/** The gear of a pet: eight places. As in the original the box of a thing shows under the mouse, two quick presses take it off, and gear of the bag that is put on a place is worn. */
import { GEAR, whyNotWear, wornBy } from "../game/petCare.ts";
import { idOf, type Pet } from "../game/pets.ts";
import { isWithin, Places } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { takesDrops } from "./carry.ts";
import { make, wordsOf } from "./dom.ts";
import { at } from "./original.ts";
import { slot } from "./frame.ts";
import { see } from "./itemView.ts";

/** The eight places of the original, four in a row. */
const [ACROSS, DOWN, IN_ROW] = [[10, 67, 124, 179], [14, 74], 4] as const;
const NOT_OFF = "Chưa tháo được. Hãy xem túi còn chỗ trống không.";
const NOT_ON = "Pet này chưa đeo được món này.";

export class PetGear {
  readonly box = make("div", "well pet-gear");
  private turn = 0;
  constructor(private readonly session: Session, private readonly tell: (words: string) => void) {}

  draw(pet: Pet): void { this.fill(pet).catch((error: unknown) => this.tell(wordsOf(error))); }
  private async fill(pet: Pet): Promise<void> {
    const turn = ++this.turn;
    const worn = await Promise.all(GEAR.map((_, index) => { const thing = this.session.things.get(wornBy(pet, index + 1)); return thing && see(thing); }));
    if (turn !== this.turn) return;
    this.box.replaceChildren(...GEAR.map((name, index) => {
      const one = worn[index];
      const element = at(slot(one?.item, () => undefined), ACROSS[index % IN_ROW]!, DOWN[Math.floor(index / IN_ROW)]!);
      takesDrops(element, (from) => { this.wear(pet, from).catch((error: unknown) => this.tell(wordsOf(error))); });
      if (!one) { element.ariaLabel = `${name}: trống`; element.append(make("span", "", name)); return element; }
      const off = (): void => this.run(this.session.undressPet(idOf(pet), one.thing.id), NOT_OFF);
      element.addEventListener("dblclick", off);
      element.addEventListener("contextmenu", (event) => { event.preventDefault(); if ((event as PointerEvent).pointerType !== "touch") off(); });
      return element;
    }));
  }
  /** The server knows which place a piece belongs to. */
  private async wear(pet: Pet, from: number): Promise<void> {
    const thing = [...this.session.things.values()].find(({ place }) => place === from);
    if (!thing?.equipment || !(isWithin(from, Places.bag) || isWithin(from, Places.pet))) return;
    const reason = whyNotWear(pet, (await see(thing)).row);
    if (reason) return this.tell(reason);
    this.run(this.session.dressPet(idOf(pet), thing.id), NOT_ON);
  }
  private run(asked: Promise<unknown>, failed: string): void { void attempt(this.session, this.tell, asked, failed); }
}
