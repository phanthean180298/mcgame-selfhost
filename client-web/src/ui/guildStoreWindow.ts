/** Kho bang: the store of a guild in the places of the original. Four pages, opened by the store building; the leader throws materials away by putting them down on the map. */
import type { Guilds } from "../game/guild.ts";
import { FIRST, STORE_PAGES, storePlaces, type GuildStore } from "../game/guildStore.ts";
import type { Session } from "../game/session.ts";
import { askBox } from "./ask.ts";
import { dragged, pressed, takesDrops } from "./carry.ts";
import { make, wordsOf } from "./dom.ts";
import { line, tabsAt } from "./exact.ts";
import { slot } from "./frame.ts";
import { see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const NAME = "Kho bang";
const ACROSS = 6;
const [STEP_X, STEP_Y] = [37, 38];
const LAST = FIRST + STORE_PAGES * 30 - 1;

export class GuildStoreWindow {
  private box: HTMLElement | undefined;
  private page = 0;
  private turn = 0;
  private readonly places = make("div");
  private readonly draw = (): void => { this.redraw().catch((error: unknown) => this.tell(wordsOf(error))); };
  constructor(private readonly store: GuildStore, private readonly guilds: Guilds, session: Session, private readonly ui: HTMLElement, world: HTMLElement, private readonly tell: (words: string) => void) {
    session.listen("onShowGuildWarehouse", () => { this.open().catch((error: unknown) => tell(wordsOf(error))); });
    takesDrops(world, (from) => { if (this.box && from >= FIRST && from <= LAST) this.askDrop(from); });
  }
  private async open(): Promise<void> {
    await Promise.all([this.guilds.load(), this.store.load()]);
    this.close();
    this.page = 0;
    const opened = Math.max(1, this.guilds.mine?.pages ?? 1);
    const tabs = tabRow(NAME, Array.from({ length: STORE_PAGES }, (_, index) => ({ name: "Kho", ...(index < opened ? {} : { shut: () => this.tell("Trang kho này chưa mở. Hãy nâng cấp kho của bang hội.") }) })), (index) => { this.page = index; this.draw(); });
    this.box = originalWindow(NAME, { width: 270, height: 280 }, () => this.close(), tabsAt(tabs, 25, 40, [39, 39, 39, 39]), at(make("div", "well"), 15, 60, 240, 205), this.places,
      line("Bang chủ có thể xóa nguyên liệu trong kho", [24, 243, 222, 18], { color: "#1deefb", align: "center" }));
    this.store.changed.add(this.draw);
    showWindow(this.ui, this.box);
    this.draw();
  }
  private close(): void {
    this.turn += 1;
    this.store.changed.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private async redraw(): Promise<void> {
    const turn = ++this.turn;
    const places = storePlaces(this.page);
    const here = new Set(places);
    const seen = new Map((await Promise.all([...this.store.things.values()].filter(({ place }) => here.has(place)).map(see))).map((one) => [one.thing.place, one]));
    if (turn !== this.turn || !this.box) return;
    this.places.replaceChildren(...places.map((place, index) => at(this.place(place, seen.get(place)), 24.5 + (index % ACROSS) * STEP_X, 63 + Math.floor(index / ACROSS) * STEP_Y)));
  }
  private place(place: number, here: Seen | undefined): HTMLElement {
    const element = slot(here?.item, here ? () => pressed({ place, picture: here.item.picture }, () => undefined) : undefined);
    element.dataset.place = String(place);
    if (!here) { element.disabled = false; element.tabIndex = -1; }
    takesDrops(element, (from) => { if (from !== place && from >= FIRST && from <= LAST) this.store.move(from, place); });
    if (here) dragged(element, place);
    return element;
  }
  private askDrop(from: number): void {
    const thing = [...this.store.things.values()].find(({ place }) => place === from);
    if (thing) askBox(this.ui, NAME, "Xác nhận hủy vật phẩm này?", () => this.store.drop(thing.id));
  }
}
