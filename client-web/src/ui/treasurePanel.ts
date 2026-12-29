/** The window of a treasure map: it identifies a map, opens it on the spot and shows what was inside. */
import "./treasurePanel.css";
import type { Owned } from "../game/items.ts";
import { nameOf } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { gainedPets, gainedThings, isIdentified, readyKind, readyMaps } from "../game/treasure.ts";
import { attempt } from "./ask.ts";
import { make, wordsOf } from "./dom.ts";
import { button, slot, type Item } from "./frame.ts";
import { hint } from "./hover.ts";
import { see } from "./itemView.ts";
import { dropWindow, originalWindow, showWindow } from "./original.ts";
import { petItem } from "./petPick.ts";
import { petTip } from "./tips.ts";

const SIZE = { width: 300, height: 260 };
const FAILED = "Chưa mở được bản đồ kho báu.";

export class TreasurePanel {
  private box: HTMLElement | undefined;
  private kind = 0;
  private won: readonly HTMLElement[] = [];
  private isBusy = false;
  private turn = 0;
  private readonly page = make("div", "well");
  private readonly draw = (): void => { void this.drawPage().catch((error: unknown) => this.tell(wordsOf(error))); };
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  /** An unidentified map is identified first. The window opens once there is an identified one. */
  async use(map: Owned): Promise<void> {
    if (this.isBusy) return;
    const kind = readyKind(map);
    if (!isIdentified(map)) {
      const before = readyMaps(this.session.things, kind).length;
      await this.deed(map);
      if (readyMaps(this.session.things, kind).length <= before) return;
    }
    [this.kind, this.won] = [kind, []];
    this.show();
  }
  /** Several maps at once: the server also identifies them, and the window shows all prizes together. */
  async openMany(map: Owned, count: number): Promise<void> {
    if (this.isBusy) return;
    const won = await this.prizesOf(map, () => this.session.openBoxes(map.id, count));
    if (won.length === 0) return;
    [this.kind, this.won] = [readyKind(map), won];
    this.show();
  }
  private show(): void {
    if (!this.box) {
      this.box = originalWindow("Bản đồ kho báu", SIZE, () => this.close(), this.page);
      this.box.classList.add("treasure");
      this.session.thingsChanged.add(this.draw);
    }
    showWindow(this.ui, this.box);
    this.draw();
  }
  private close(): void {
    this.turn += 1;
    this.session.thingsChanged.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private async deed(map: Owned, done: () => Promise<unknown> = () => this.session.use(map.id, 1, false)): Promise<void> {
    this.isBusy = true;
    try { await attempt(this.session, this.tell, done(), FAILED); } finally { this.isBusy = false; }
  }
  private async open(map: Owned): Promise<void> {
    if (this.isBusy) return;
    const all = await this.prizesOf(map);
    if (all.length > 0) this.won = all;
    if (this.box) this.draw();
  }
  private async prizesOf(map: Owned, done?: () => Promise<unknown>): Promise<readonly HTMLElement[]> {
    const { things, pets } = this.session;
    await this.deed(map, done);
    const [won, newPets] = [gainedThings(things, this.session.things), gainedPets(pets, this.session.pets)];
    return [
      ...(await Promise.all(won.map(async (one) => this.prize((await see(one)).item)))),
      ...newPets.map((pet) => { const one = this.prize({ ...petItem(pet), name: nameOf(pet) }); hint(one, () => petTip(pet)); return one; }),
    ];
  }
  private prize(item: Item): HTMLElement {
    const name = make("span", "", item.count > 1 ? `${item.name} x${item.count}` : item.name);
    name.dataset.quality = item.quality;
    return make("div", "", slot(item), name);
  }
  private async drawPage(): Promise<void> {
    const turn = ++this.turn;
    const maps = readyMaps(this.session.things, this.kind);
    const [map] = maps;
    const seen = map && (await see(map));
    if (turn !== this.turn || !this.box) return;
    const about = seen ? make("div", "treasure-map", slot({ ...seen.item, count: 1 }), make("h3", "", seen.item.name)) : make("h3", "", "Đã dùng hết bản đồ.");
    const words = make("p", "", map ? `Mở được ngay tại chỗ. Còn ${maps.length} bản đồ loại này.` : "");
    const prizes = make("div", "treasure-won", ...this.won);
    prizes.ariaLive = "polite";
    const press = button(this.won.length > 0 ? "Mở tiếp" : "Mở kho báu", "plain", () => { if (map) { press.disabled = true; void this.open(map).catch((error: unknown) => this.tell(wordsOf(error))).finally(() => { if (this.box) this.draw(); }); } });
    press.disabled = !map || this.isBusy;
    this.page.replaceChildren(about, words, prizes, make("div", "treasure-deeds", press, button("Đóng", "plain", () => this.close())));
  }
}
