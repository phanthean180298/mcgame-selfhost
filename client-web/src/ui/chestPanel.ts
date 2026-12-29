/** Kho: the chest in the places of the original, beside the bag. Twenty pages of thirty places, opened one by one. */
import { CHEST_BOOK, CHEST_PAGES, chestPages, chestPlaces } from "../game/chest.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { make, wordsOf } from "./dom.ts";
import { tabsAt } from "./exact.ts";
import { button, slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { dragged, pressed, takesDrops } from "./carry.ts";
import { see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";
import { tabStrip } from "./tabStrip.ts";

const SIZE = { width: 270, height: 280 };
const ACROSS = 6;
const [STEP_X, STEP_Y] = [37, 38];
const TAB = 41;

export class ChestPanel {
  private box: HTMLElement | undefined;
  private page = 0;
  private turn = 0;
  private opened = 0;
  private readonly places = make("div");
  private readonly draw = (): void => { void this.redraw().catch((error: unknown) => this.tell(wordsOf(error))); };
  private readonly grown = (): void => { if (this.box && chestPages(this.session.self) !== this.opened) { this.close(); this.show(); } };
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  get window(): HTMLElement | undefined { return this.box; }
  show(): void {
    if (this.box) return showWindow(this.ui, this.box);
    const { session } = this;
    this.opened = chestPages(session.self);
    this.page = 0;
    const tabs = tabRow("Kho", Array.from({ length: CHEST_PAGES }, (_, index) => ({ name: `Kho ${index + 1}`, ...(index < this.opened ? {} : { shut: () => this.grow() }) })), (index) => { this.page = index; this.draw(); });
    [...tabs.children].forEach((head, index) => takesDrops(head as HTMLElement, (from) => { if (index < this.opened) this.send("moveItemToPage", from, 2, index + 1); else this.grow(); }));
    this.box = originalWindow("Kho", SIZE, () => this.close(), tabStrip(tabsAt(tabs, 25, 40, Array.from({ length: CHEST_PAGES }, () => TAB - 1)), CHEST_PAGES, TAB, 4),
      tabsAt(make("div", "tabs", hint(Object.assign(button("Xếp", "plain", () => this.sort()), { className: "" }), "Sắp xếp kho")), 226, 40, [28]), at(make("div", "well"), 15, 60, 240, 205), this.places);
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
    session.sendOnly("closeBank");
  }

  private async redraw(): Promise<void> {
    const turn = ++this.turn;
    const places = chestPlaces(this.page);
    const here = new Set(places);
    const seen = new Map((await Promise.all([...this.session.things.values()].filter(({ place }) => here.has(place)).map(see))).map((one) => [one.thing.place, one]));
    if (turn !== this.turn || !this.box) return;
    this.places.replaceChildren(...places.map((place, index) => at(this.place(place, seen.get(place)), 24.5 + (index % ACROSS) * STEP_X, 66 + Math.floor(index / ACROSS) * STEP_Y)));
  }
  private place(place: number, here: Seen | undefined): HTMLElement {
    const take = (): void => this.send("bagToBank", place, 2);
    const element = slot(here?.item, here ? () => pressed({ place, picture: here.item.picture }, take) : undefined);
    element.dataset.place = String(place);
    /** A disabled button takes no drops. */
    if (!here) { element.disabled = false; element.tabIndex = -1; }
    takesDrops(element, (from) => { if (from !== place) this.send("moveItem", from, place); });
    if (!here) return element;
    dragged(element, place);
    element.addEventListener("contextmenu", (event) => { event.preventDefault(); take(); });
    return element;
  }
  private sort(): void {
    askBox(this.ui, "Xếp", "Xác nhận sắp xếp kho?", () => this.send("bankSort"));
  }
  private grow(): void {
    const { thing } = this.session.pileOf(CHEST_BOOK);
    if (!thing) return this.tell("Trang kho này chưa mở. Hãy dùng Sách Mở Rộng Kho để mở thêm.");
    askBox(this.ui, "Mở rộng kho", "Dùng 1 Sách Mở Rộng Kho để mở thêm một trang kho?", () => void attempt(this.session, this.tell, this.session.use(thing.id, 1, false), "Chưa mở được trang kho."));
  }
  private send(call: string, ...parts: readonly number[]): void {
    void attempt(this.session, this.tell, this.session.ask(call, ...parts).then(() => this.draw()), "Chưa chuyển được món này.");
  }
}
