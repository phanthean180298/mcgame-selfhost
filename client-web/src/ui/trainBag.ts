/** The bag beside the training window: the pets above, sorted by colour, the pills below. A press puts a thing into the place that takes it. */
import { idOf, type Pet } from "../game/pets.ts";
import type { Size } from "./original.ts";
import { takerOf, type PetTaker } from "../game/trainPlaces.ts";
import { explain, type Seen } from "./itemView.ts";
import { colourTabs, ofColour, petItem, type Colour } from "./petPick.ts";
import { petTip } from "./tips.ts";
import { bagHandle, foldBag, type FoldBag, type Later } from "./workshopBag.ts";
import { isUpright } from "./tables.ts";

export interface PillTaker { readonly takes: (one: Seen) => boolean; readonly put: (one: Seen) => void }
const [HANDLE, HANDLE_TOP, WIDER] = [446, 110, 252] as const;

export class TrainBag {
  /** The places of the page that is shown. */
  pets: PetTaker[] = [];
  pills: PillTaker[] = [];
  private bag: FoldBag | undefined;
  private isOpen = true;
  private colour: Colour;
  constructor(private readonly tell: (words: string) => void, private readonly openShop: () => void, private readonly redraw: () => void) {}

  /** On an upright phone there is no room beside the window. */
  join(box: HTMLElement, { width, height }: Size): void {
    this.bag = undefined;
    if (isUpright()) return;
    const bag = foldBag(width - 2, height - 41, this.openShop, this.redraw, (first) => colourTabs(() => this.colour, (colour) => { this.colour = colour; first(); }, 0.87));
    this.bag = bag;
    const handle = bagHandle(box, bag.view, [HANDLE, HANDLE_TOP], [width, width + WIDER], (opens) => { this.isOpen = opens; });
    box.append(handle);
    if (this.isOpen) handle.click();
  }
  clear(): void { [this.pets, this.pills] = [[], []]; }
  draw(pets: readonly Pet[], pills: readonly Seen[]): void {
    const fits = (one: Seen): boolean => this.pills.some(({ takes }) => takes(one));
    const sorted = [...pills.filter(fits), ...pills.filter((one) => !fits(one))];
    this.bag?.draw("Pet", ofColour(pets, this.colour).map((pet): Later => async () => ({ item: petItem(pet), press: () => this.putPet(pet), about: () => petTip(pet) })),
      sorted.map((one): Later => async () => ({ item: one.item, press: () => this.putPill(one), about: () => explain(one) })));
  }
  private putPet(pet: Pet): void {
    const place = takerOf(this.pets, pet);
    if (!place) return this.tell((this.pets.find(({ isFull }) => !isFull) ?? this.pets[0])?.none ?? "Trang này không dùng pet.");
    place.put(idOf(pet));
    this.redraw();
  }
  private putPill(one: Seen): void {
    const place = this.pills.find(({ takes }) => takes(one));
    if (place) place.put(one); else this.tell("Trang này không có ô nào nhận món này.");
  }
}
