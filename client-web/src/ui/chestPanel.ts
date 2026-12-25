/** Kho: the chest in the places of the original, beside the bag. Five pages of thirty places, opened one by one. */
import type { Owned } from "../game/items.ts";
import { CHEST_BOOK, CHEST_PAGES, chestPages, chestPlaces } from "../game/chest.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { make, wordsOf } from "./dom.ts";
import { press, tabsAt } from "./exact.ts";
import { button, slot } from "./frame.ts";
import { explain, see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow, tipOf } from "./original.ts";
import { tabRow } from "./tables.ts";

const SIZE = { width: 270, height: 280 };
const ACROSS = 6;
const [STEP_X, STEP_Y] = [37, 38];
const SORT_WAIT = 30_000;
const TWICE = 400;

export class ChestPanel {
  private box: HTMLElement | undefined;
  private page = 0;
  private chosen = 0;
  private turn = 0;
  private opened = 0;
  private pressed = { id: 0, at: 0 };
  private sortedAt = -SORT_WAIT;
  private readonly places = make("div");
  private readonly draw = (): void => { void this.redraw().catch((error: unknown) => this.tell(wordsOf(error))); };
  private readonly grown = (): void => { if (this.box && chestPages(this.session.self) !== this.opened) { this.close(); this.show(); } };
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  show(): void {
    if (this.box) return showWindow(this.ui, this.box);
    const { session } = this;
    this.opened = chestPages(session.self);
    [this.page, this.chosen] = [0, 0];
    const tabs = tabRow("Kho", Array.from({ length: CHEST_PAGES }, (_, index) => ({ name: "Kho", ...(index < this.opened ? {} : { shut: () => this.grow() }) })), (index) => { [this.page, this.chosen] = [index, 0]; this.draw(); });
    [...tabs.children].forEach((head, index) => this.takeDrop(head as HTMLElement, (from) => { if (index < this.opened) this.send("moveItemToPage", from, 2, index + 1); else this.grow(); }));
    this.box = originalWindow("Kho", SIZE, () => this.close(), tabsAt(tabs, 25, 40, Array.from({ length: CHEST_PAGES }, () => 40)),
      press("Xếp", [230, 40, 26, 20], "plain", () => this.sort()), at(make("div", "well"), 15, 60, 240, 205), this.places);
    session.thingsChanged.add(this.draw);
    session.selfChanged.add(this.grown);
    session.onTwice = (thing) => this.send("bagToBank", thing.place, 2);
    showWindow(this.ui, this.box);
    this.draw();
  }
  close(): void {
    if (!this.box) return;
    const { session } = this;
    this.turn += 1;
    session.thingsChanged.delete(this.draw);
    session.selfChanged.delete(this.grown);
    session.onTwice = undefined;
    dropWindow(this.box);
    this.box = undefined;
    session.ask("closeBank").catch((error: unknown) => console.warn("The chest was closed without an answer.", error));
  }

  private async redraw(): Promise<void> {
    const turn = ++this.turn;
    const places = chestPlaces(this.page);
    const here = new Set(places);
    const seen = new Map((await Promise.all([...this.session.things.values()].filter(({ place }) => here.has(place)).map(see))).map((one) => [one.thing.place, one]));
    if (turn !== this.turn || !this.box) return;
    this.places.replaceChildren(...places.map((place, index) => at(this.place(place, seen.get(place)), 24.5 + (index % ACROSS) * STEP_X, 66 + Math.floor(index / ACROSS) * STEP_Y)));
    const one = [...seen.values()].find(({ thing }) => thing.id === this.chosen);
    tipOf(this.box, one && explain(one, button("Lấy ra", "main", () => this.send("bagToBank", one.thing.place, 2))), this.places.querySelector('[aria-pressed="true"]'), () => { this.chosen = 0; this.draw(); });
  }
  private place(place: number, here: Seen | undefined): HTMLElement {
    const element = slot(here?.item, here ? () => this.press(here.thing) : undefined);
    /** A disabled button takes no drops. */
    if (!here) { element.disabled = false; element.tabIndex = -1; }
    this.takeDrop(element, (from) => { if (from !== place) this.send("moveItem", from, place); });
    if (!here) return element;
    element.ariaPressed = String(here.thing.id === this.chosen);
    element.draggable = true;
    element.addEventListener("dragstart", (event) => event.dataTransfer?.setData("text/plain", String(place)));
    element.addEventListener("contextmenu", (event) => { event.preventDefault(); this.send("bagToBank", place, 2); });
    return element;
  }
  private takeDrop(element: HTMLElement, done: (from: number) => void): void {
    element.addEventListener("dragover", (event) => event.preventDefault());
    element.addEventListener("drop", (event) => { event.preventDefault(); const from = Number(event.dataTransfer?.getData("text/plain")); if (from > 0) done(from); });
  }
  /** One press explains a thing, two quick ones bring it to the bag. */
  private press({ id, place }: Owned): void {
    const now = performance.now();
    const isSecond = this.pressed.id === id && now - this.pressed.at < TWICE;
    this.pressed = { id, at: isSecond ? 0 : now };
    if (isSecond) return this.send("bagToBank", place, 2);
    this.chosen = this.chosen === id ? 0 : id;
    this.draw();
  }
  private sort(): void {
    const left = Math.ceil((this.sortedAt + SORT_WAIT - performance.now()) / 1000);
    if (left > 0) return this.tell(`Hãy đợi ${left} giây nữa rồi sắp xếp.`);
    askBox(this.ui, "Xếp", "Xác nhận sắp xếp kho?", "Sắp xếp", () => { this.sortedAt = performance.now(); this.send("bankSort"); });
  }
  private grow(): void {
    const { thing } = this.session.pileOf(CHEST_BOOK);
    if (!thing) return this.tell("Trang kho này chưa mở. Hãy dùng Sách Mở Rộng Kho để mở thêm.");
    askBox(this.ui, "Mở rộng kho", "Dùng 1 Sách Mở Rộng Kho để mở thêm một trang kho?", "Mở", () => void attempt(this.session, this.tell, this.session.use(thing.id, 1, false), "Chưa mở được trang kho."));
  }
  private send(call: string, ...parts: readonly number[]): void {
    this.chosen = 0;
    void attempt(this.session, this.tell, this.session.ask(call, ...parts).then(() => this.draw()), "Chưa chuyển được món này.");
  }
}
