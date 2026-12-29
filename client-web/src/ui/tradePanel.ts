/** The window of a trade (TradePanel): the other side at the left, the own side at the right. */
import "./tradePanel.css";
import { BAG_PAGES, pagesOf } from "../game/bag.ts";
import { numberOf } from "../game/hero.ts";
import { lying, Places, type Owned } from "../game/items.ts";
import { isLocked } from "../game/petTraining.ts";
import { idOf, isFighting, nameOf } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { Trade, type Offer, type Stage } from "../game/trade.ts";
import { askPassword, attempt } from "./ask.ts";
import type { BagPanel } from "./bagPanel.ts";
import { takesPets } from "./carry.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, type Spot } from "./exact.ts";
import { slot, type Item } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { petItem } from "./petPick.ts";
import { petTip } from "./tips.ts";

const TOPS = [125, 172, 218, 265, 311];
const [THEIRS, MINE] = [16, 241];
const [THINGS, PETS, WIDE, HIGH] = [4, 110, 100, 41];
const [ADD, REMOVE] = ["Nhấp đôi vào vật phẩm trong túi đồ để thêm vào", "Nhấp đôi vào vật phẩm trong khung giao dịch để xóa"];
const STATES: Readonly<Record<Stage, string>> = { open: "", locked: "Đã khóa", confirmed: "Đã xác nhận" };

export class TradePanel {
  private box: HTMLElement | undefined;
  private readonly body = make("div");
  private readonly trade: Trade;
  private readonly take = (thing: Owned): void => this.trade.addThing(thing);
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly bag: BagPanel, private readonly tell: (words: string) => void) {
    this.trade = new Trade(session, { tell, opened: () => this.open(), closed: () => this.close() });
    this.trade.changed.add(() => this.draw());
  }
  ask(id: string, name: string): void { void attempt(this.session, this.tell, this.trade.ask(id, name), "Chưa giao dịch được."); }
  private open(): void {
    this.box = originalWindow("Giao dịch", { width: 471, height: 449 }, () => this.trade.stop(), at(make("div", "well"), 15, 40, 441, 394), this.body);
    this.box.classList.add("trade");
    this.session.onTwice = this.take;
    this.draw();
    showWindow(this.ui, this.box);
    this.bag.show(this.box);
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    if (this.session.onTwice === this.take) this.session.onTwice = undefined;
  }
  private draw(): void {
    const { trade } = this;
    if (!this.box || !trade.other) return;
    const isOpen = trade.stage === "open";
    const lock = press("Khóa", [154, 406, 48, 23], "plain", () => { lock.disabled = true; void attempt(this.session, this.tell, trade.lock().finally(() => this.draw()), "Chưa khóa được."); });
    lock.disabled = !isOpen;
    const confirm = press("Giao dịch", [212, 406, 48, 23], "plain", () => this.confirm());
    confirm.disabled = trade.stage === "confirmed";
    this.body.replaceChildren(
      ...this.side(THEIRS, trade.other.name, STATES[trade.theirStage] || ADD, trade.theirs), ...this.side(MINE, String(this.session.self.name ?? ""), STATES[trade.stage] || REMOVE, trade.mine),
      ...this.coins(THEIRS, trade.theirs, false), ...this.coins(MINE, trade.mine, isOpen),
      hint(lock, "Sau khi khóa thì đối phương mới có thể giao dịch vật phẩm"), confirm, press("Hủy", [270, 407, 48, 23], "plain", () => trade.stop()));
  }
  private side(left: number, name: string, state: string, offer: Offer): readonly HTMLElement[] {
    const isMine = left === MINE;
    const isOpen = isMine && this.trade.stage === "open";
    return [
      line(name, [left + 5, 45, 204, 22], { size: 14, align: "center", ...(isMine ? {} : { color: "#ff0000" }) }), line(state, [left + 5, 69, 204, 20], { align: "center" }), line("Vật Phẩm", [left + 44, 105, 60, 18]), line("Pet", [left + 150, 105, 40, 18]),
      ...offer.things.map((thing, index) => {
        const place = this.place(left + THINGS, TOPS[index]!, isOpen ? (thing ? () => this.trade.removeThing(index) : () => { this.bag.show(this.box); this.tell(ADD); }) : undefined, thing !== undefined, "Số lượng");
        if (thing) see(thing).then((seen) => { this.show(place, seen.item, "Số lượng", thing.count); hint(place, () => explain(seen)); }).catch((error: unknown) => console.warn("A traded thing could not be shown.", error));
        return place;
      }),
      ...offer.pets.map((pet, index) => {
        const place = this.place(left + PETS, TOPS[index]!, isOpen ? (pet ? () => this.trade.removePet(index) : () => { this.bag.show(this.box); this.tell("Kéo pet từ túi đồ vào ô này để thêm vào"); }) : undefined, pet !== undefined, "Cấp độ");
        if (isOpen && !pet) takesPets(place, (id) => this.putPet(id, index));
        if (pet) { this.show(place, { ...petItem(pet), name: nameOf(pet) }, "Cấp độ", numberOf(pet, "level")); hint(place, () => petTip(pet)); }
        return place;
      }),
    ];
  }
  /** A filled place of the own side is emptied by two quick presses, as in the original. */
  private place(left: number, top: number, act: (() => void) | undefined, isFull: boolean, unit: string): HTMLButtonElement {
    const place = at(make("button", "plate trade-place"), left, top, WIDE, HIGH) as HTMLButtonElement;
    place.type = "button";
    place.ariaLabel = "Ô trống";
    place.append(at(slot(undefined), 4, 5), ...this.amount(unit, 0));
    if (act) place.addEventListener(isFull ? "dblclick" : "click", act);
    else place.classList.add("still");
    return place;
  }
  private amount(unit: string, count: number): readonly HTMLElement[] {
    return [line(unit, [40, 20, 34, 18]), line(String(count), [63, 20, 32, 18], { align: "right" })];
  }
  private show(place: HTMLElement, item: Item, unit: string, count: number): void {
    place.ariaLabel = item.name;
    const name = line(item.name, [37, 3, 62, 18]);
    name.dataset.quality = item.quality;
    place.replaceChildren(at(slot({ ...item, count: 1 }), 4, 5), name, ...this.amount(unit, count));
  }
  private coins(left: number, { money, gold }: Offer, isOpen: boolean): readonly HTMLElement[] {
    const one = (key: "money" | "gold", x: number, value: number): readonly HTMLElement[] => {
      const [name, spot] = [key === "money" ? "Bạc" : "Vàng", [left + x + 17, 364, 78, 18] as Spot];
      return [at(Object.assign(make("i", `cash ${key}`), { title: `${name}:${number.format(value)}` }), left + x, 364, 16, 16),
        isOpen ? this.payment(spot, name, value, numberOf(this.session.self, key), (count) => this.trade.pay({ [key]: count })) : line(number.format(value), spot, { size: 10 })];
    };
    return [...one("money", 5, money), ...one("gold", 111, gold)];
  }
  private payment(spot: Spot, name: string, value: number, most: number, changed: (count: number) => void): HTMLElement {
    const input = Object.assign(make("input", "payment"), { type: "text", value: String(value), inputMode: "numeric", ariaLabel: name, autocomplete: "off" });
    const read = (): number => Math.min(most, Math.max(0, Math.floor(Number(input.value) || 0)));
    input.addEventListener("input", () => changed(read()));
    input.addEventListener("change", () => { input.value = String(read()); });
    return at(input, ...spot);
  }
  private putPet(id: number, place: number): void {
    const pet = this.session.pets.get(id);
    if (!pet || this.trade.mine.pets.some((one) => one && idOf(one) === id)) return;
    if (isLocked(pet)) return this.tell("Không thể giao dịch pet đã khóa!");
    if (isFighting(pet)) return this.tell("Pet đang xuất chiến, không thể giao dịch.");
    this.trade.addPet(pet, place);
  }
  private confirm(): void {
    const { trade, session } = this;
    if (trade.stage !== "locked") return this.tell("Vui lòng khóa giao dịch!");
    if (trade.theirStage === "open") return this.tell("Đối phương chưa khóa giao dịch.");
    const { things, pets } = trade.theirs;
    const places = pagesOf(session.self).slice(0, BAG_PAGES).reduce((all, page) => all + (page.open ? page.places.length : 0), 0);
    const isBagFull = lying(session.things, Places.bag).size + things.filter(Boolean).length > places;
    const isPetFull = pets.some(Boolean) && session.pets.size + pets.filter(Boolean).length > numberOf(session.self, "petMaxNum") + trade.mine.pets.filter(Boolean).length;
    if (isBagFull || isPetFull) return this.tell(isBagFull && isPetFull ? "Không đủ chỗ trống trong túi đồ và túi pet!" : isBagFull ? "Không có đủ không gian túi đồ!" : "Không đủ Ô Pet!");
    askPassword(this.ui, "Giao dịch vật phẩm", (word) => void attempt(session, this.tell, trade.confirm(word), "Giao dịch chưa thành công."), { again: session.lock.isShut("gold") });
  }
}
