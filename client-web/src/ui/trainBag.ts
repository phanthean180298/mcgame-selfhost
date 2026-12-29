/** The bag beside the training window: the pets above, sorted by colour, and below what the page takes. A press puts a thing into its place. */
import { idOf, type Pet } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import type { Size } from "./original.ts";
import { takerOf, type PetTaker } from "../game/trainPlaces.ts";
import { explain, type Seen } from "./itemView.ts";
import { colourTabs, ofColour, petItem, type Colour } from "./petPick.ts";
import { petTip } from "./tips.ts";
import { QuickShop, type Takes } from "./quickShop.ts";
import { bagHandle, foldBag, PET_BAG, type FoldBag, type Later } from "./workshopBag.ts";
import { isUpright } from "./tables.ts";

/** Another window that is filled from this bag while it is open. */
export interface Guest { readonly pets: readonly PetTaker[]; readonly pills: readonly PillTaker[]; readonly holds: (id: number) => boolean }
export interface PillTaker { readonly takes: (one: Seen) => boolean; readonly put: (one: Seen) => void }
/** Places of the original: the handle at the right edge, the bag beyond it, and how wide the window is with it. */
const [HANDLE, HANDLE_TOP, BAG, WIDE] = [444, 100, 457, 702] as const;

export class TrainBag {
  /** The places of the page that is shown. */
  pets: PetTaker[] = [];
  pills: PillTaker[] = [];
  private guest: Guest | undefined;
  private bag: FoldBag | undefined;
  private handle: HTMLElement | undefined;
  private isOpen = true;
  private colour: Colour;
  private readonly shop: QuickShop;
  constructor(session: Session, private readonly tell: (words: string) => void, private readonly redraw: () => void) { this.shop = new QuickShop(session, tell); }

  /** On an upright phone there is no room beside the window. */
  join(box: HTMLElement, { width }: Size): void {
    [this.bag, this.handle] = [undefined, undefined];
    if (isUpright()) return;
    const bag = foldBag(BAG, PET_BAG, this.shop, this.redraw, (first) => colourTabs(() => this.colour, (colour) => { this.colour = colour; first(); }));
    [this.bag, this.handle] = [bag, undefined];
    const handle = bagHandle(box, bag.view, [HANDLE, HANDLE_TOP], [width, WIDE], (opens) => { this.isOpen = opens; });
    this.handle = handle;
    box.append(handle);
    if (this.isOpen) handle.click();
  }
  get isBeside(): boolean { return this.bag !== undefined; }
  open(): void { if (!this.bag?.view.isConnected) this.handle?.click(); }
  serve(guest: Guest | undefined): void { this.guest = guest; this.redraw(); }
  /** Whether a pet lies in the window that is filled now. */
  holds(id: number, own: readonly number[]): boolean { return this.guest ? this.guest.holds(id) : own.includes(id); }
  clear(): void { [this.pets, this.pills] = [[], []]; }
  /** What the page "Cửa hàng" of the bag has on sale. */
  sell(takes: Takes): void { this.shop.show(takes); }
  draw(pets: readonly Pet[], pills: readonly Seen[]): void {
    const fitting = pills.filter((one) => (this.guest ?? this).pills.some(({ takes }) => takes(one)));
    this.bag?.draw("Pet", ofColour(pets, this.colour).map((pet): Later => async () => ({ item: petItem(pet), press: () => this.putPet(pet), about: () => petTip(pet) })),
      fitting.map((one): Later => async () => ({ item: one.item, press: () => this.putPill(one), about: () => explain(one) })));
  }
  private putPet(pet: Pet): void {
    const { pets } = this.guest ?? this;
    const place = takerOf(pets, pet);
    if (!place) return this.tell((pets.find(({ isFull }) => !isFull) ?? pets[0])?.none ?? "Trang này không dùng pet.");
    place.put(idOf(pet));
  }
  private putPill(one: Seen): void {
    const place = (this.guest ?? this).pills.find(({ takes }) => takes(one));
    if (place) place.put(one); else this.tell("Trang này không có ô nào nhận món này.");
  }
}
