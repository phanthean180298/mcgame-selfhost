/** What the pages of the training window share: the pet, what lies in the places, and doing one thing after the other. */
import { lying, Places } from "../game/items.ts";
import { idOf, inOrder, type Pet } from "../game/pets.ts";
import { isPetBook } from "../game/petCare.ts";
import { Pill, pillOf, type PillKind } from "../game/petTraining.ts";
import { petsOn, type TrainPage } from "../game/trainPlaces.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { line, press, type Spot } from "./exact.ts";
import { see, type Seen } from "./itemView.ts";
import type { TrainBag } from "./trainBag.ts";
import { petSlot, thingSlot, type Desk } from "./trainSlots.ts";

/** Where only one kind of pill will do, it lies in its place by itself. */
const READY: Partial<Record<TrainPage, readonly [kind: PillKind, template: number]>> = { "Phục Sinh": [Pill.growth, 1870], "Tẩy Điểm": [Pill.points, 1526] };
export const CYAN = "#1deefb";
export const RED = "#d60606";
export const MOST_STONES = 5;
type Corner = readonly [left: number, top: number];

export class TrainBoard {
  main = 0;
  /** Pets that will be used up. */
  used: readonly number[] = [];
  told = "";
  stones = MOST_STONES;
  kind = 0;
  element = 0;
  book: Seen | undefined;
  private readonly pills = new Map<PillKind, number>();
  private things: readonly Seen[] = [];
  private isBusy = false;

  constructor(readonly session: Session, readonly ui: HTMLElement, readonly tell: (words: string) => void, readonly desk: Desk, private readonly bag: TrainBag, readonly draw: () => void) {}

  get pet(): Pet | undefined { return this.session.pets.get(this.main); }
  get all(): readonly Pet[] { return inOrder(this.session.pets); }
  get usedPets(): readonly Pet[] { return this.used.map((id) => this.session.pets.get(id)).filter((one) => one !== undefined); }
  empty(): void { [this.used, this.told, this.book, this.stones, this.kind, this.element] = [[], "", undefined, MOST_STONES, 0, 0]; this.pills.clear(); }
  /** Another page has places of its own. */
  turn(): void { [this.used, this.told] = [[], ""]; this.desk.away(); }

  /** Reads the bag and forgets what is gone. Says no when a newer drawing has begun. */
  async read(page: TrainPage, isLate: () => boolean): Promise<boolean> {
    const { things, pets } = this.session;
    const goods = await Promise.all([...lying(things, Places.bag).values(), ...lying(things, Places.pet).values()].filter(({ equipment }) => !equipment).map(see));
    if (isLate()) return false;
    this.things = goods.filter(({ thing, row }) => pillOf(thing.template) || isPetBook(row));
    this.book = this.things.find(({ thing }) => thing.id === this.book?.thing.id);
    if (!pets.has(this.main)) this.main = 0;
    this.used = this.used.filter((id) => pets.has(id) && id !== this.main);
    for (const [kind, id] of this.pills) if (!things.has(id)) this.pills.delete(kind);
    this.layReady(page);
    this.bag.clear();
    return true;
  }
  private layReady(page: TrainPage): void {
    const [kind, template] = READY[page] ?? [];
    if (!kind || this.pills.has(kind)) return;
    const piles = this.things.filter(({ thing }) => thing.template === template);
    const pile = piles.find(({ thing }) => thing.bound) ?? piles[0];
    if (pile) this.pills.set(kind, pile.thing.id);
  }
  /** After the page has made its places: the bag beside it shows what is left for them. */
  showBag(page: TrainPage): void {
    const lies = new Set([...this.pills.values(), this.book?.thing.id]);
    this.bag.draw(petsOn(page, this.all).filter((one) => idOf(one) !== this.main && !this.used.includes(idOf(one))), this.things.filter(({ thing }) => !lies.has(thing.id)));
  }

  petPlace(head: string, [left, top]: Corner, pet: Pet | undefined, pets: () => readonly Pet[], none: string, put: (id: number) => void): HTMLElement {
    const done = (id: number): void => { put(id); this.draw(); };
    this.bag.pets.push({ isFull: pet !== undefined, pets, none, put: done });
    return petSlot(this.desk, { head, left, top, pet, pets, none, put: done });
  }
  /** The place for the pet itself. A pet this page cannot take stays outside. */
  mainPlace(head: string, corner: Corner, fits: (pet: Pet) => boolean, none: string): readonly [place: HTMLElement, pet: Pet | undefined] {
    const pet = this.pet && fits(this.pet) ? this.pet : undefined;
    return [this.petPlace(head, corner, pet, () => this.all.filter(fits), none, (id) => { [this.used, this.told] = [[], ""]; this.main = id; }), pet];
  }
  pill(...kinds: readonly PillKind[]): Seen | undefined {
    const ids = kinds.map((kind) => this.pills.get(kind));
    return this.things.find(({ thing }) => ids.includes(thing.id));
  }
  pillPlace(head: string, corner: Corner, kinds: readonly PillKind[], none: string, fits: (one: Seen) => boolean = () => true): HTMLElement {
    const takes = (one: Seen): boolean => kinds.some((kind) => kind === pillOf(one.thing.template)?.[0]) && fits(one);
    return this.thingPlace(head, corner, this.pill(...kinds), takes, none, (one) => { for (const kind of kinds) this.pills.delete(kind); if (one) this.pills.set(pillOf(one.thing.template)![0], one.thing.id); });
  }
  bookPlace(head: string, corner: Corner, none: string): HTMLElement {
    return this.thingPlace(head, corner, this.book, ({ row }) => isPetBook(row), none, (one) => { this.book = one; });
  }
  private thingPlace(head: string, [left, top]: Corner, on: Seen | undefined, takes: (one: Seen) => boolean, none: string, put: (one: Seen | undefined) => void): HTMLElement {
    const done = (one: Seen | undefined): void => { this.told = ""; put(one); this.draw(); };
    this.bag.pills.push({ takes, put: done });
    return thingSlot(this.desk, { head, left, top, on, things: () => this.things.filter(takes), none, put: done });
  }

  /** The line of the original that tells the outcome. */
  toldLine(left: number, top: number): HTMLElement { return line(this.told, [left, top, 444 - left, 20], { color: RED }); }
  /** A button that rests while something is missing, as in the original. Resting on it tells what. */
  deed(words: string, spot: Spot, missing: string, act: () => void): HTMLElement {
    const one = press(words, spot, "plain", act);
    one.disabled = this.isBusy || missing !== "";
    if (missing) one.title = missing;
    return one;
  }
  run(act: () => Promise<unknown>): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.told = "";
    this.desk.away();
    this.draw();
    void attempt(this.session, this.tell, act(), "Chưa làm được việc này.").finally(() => { this.isBusy = false; this.draw(); });
  }
}
