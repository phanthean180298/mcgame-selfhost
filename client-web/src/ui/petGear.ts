/** The gear of a pet: eight places, and what in the bag fits the chosen one. */
import { GEAR, gearPlace, whyNotWear, wornBy } from "../game/petCare.ts";
import { idOf, type Pet } from "../game/pets.ts";
import { lying, Places } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { make, wordsOf } from "./dom.ts";
import { button, slot } from "./frame.ts";
import { explain, see, type Seen } from "./itemView.ts";

export class PetGear {
  readonly box = make("div", "pet-gear");
  private place = 1;
  private turn = 0;
  private pet: Pet = {};
  constructor(private readonly session: Session, private readonly tell: (words: string) => void) {}

  draw(pet: Pet): void {
    this.pet = pet;
    this.fill(pet).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async fill(pet: Pet): Promise<void> {
    const turn = ++this.turn;
    const { things } = this.session;
    const owned = [...lying(things, Places.bag).values(), ...lying(things, Places.pet).values()].filter(({ equipment }) => equipment);
    const [worn, bag] = await Promise.all([
      Promise.all(GEAR.map((_, index) => { const thing = things.get(wornBy(pet, index + 1)); return thing && see(thing); })),
      Promise.all(owned.map(see)),
    ]);
    if (turn !== this.turn) return;
    const places = make("div", "gear-places", ...GEAR.map((name, index) => {
      const element = slot(worn[index]?.item, () => { this.place = index + 1; this.draw(this.pet); });
      if (!worn[index]) { element.ariaLabel = `${name}: trống`; element.append(make("span", "", name)); }
      element.ariaPressed = String(this.place === index + 1);
      return element;
    }));
    const on = worn[this.place - 1];
    const fitting = bag.filter(({ row }) => gearPlace(row) === this.place);
    this.box.replaceChildren(places, make("h3", "", GEAR[this.place - 1]!), ...(on ? [explain(on, this.act("Tháo ra", () => this.session.undressPet(idOf(pet), on.thing.id), "Chưa tháo được. Hãy xem túi còn chỗ trống không."))] : []),
      ...fitting.map((one) => this.offer(pet, one, Boolean(on))),
      ...(fitting.length === 0 ? [make("p", "soft", "Trong túi không có món nào cho ô này.")] : []));
  }
  private offer(pet: Pet, one: Seen, change: boolean): HTMLElement {
    const reason = whyNotWear(pet, one.row);
    return explain(one, reason ? make("p", "soft", reason) : this.act(change ? "Đổi sang món này" : "Đeo", () => this.session.dressPet(idOf(pet), one.thing.id), "Pet này chưa đeo được món này."));
  }
  private act(words: string, run: () => Promise<unknown>, failed: string): HTMLElement {
    const press = button(words, "main", () => {
      press.disabled = true;
      void attempt(this.session, this.tell, run(), failed).finally(() => { press.disabled = false; });
    });
    return press;
  }
}
