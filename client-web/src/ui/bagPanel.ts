/** The bag in the places of the original: its pages, the pets below, the six tools and the money. Beside the shop of a person it sells. */
import "./bagPanel.css";
import { pagesOf, type Page } from "../game/bag.ts";
import { isWithin, Places, type Owned } from "../game/items.ts";
import { idOf, inOrder, isFighting, looksOf, nameOf, shownRank } from "../game/pets.ts";
import type { Coin } from "../game/moneyLock.ts";
import { PURSES, type Purse, type Sales } from "../game/shop.ts";
import { portraitOf } from "../world/look.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { BagDeeds } from "./bagDeeds.ts";
import { openPage } from "./bagPages.ts";
import { armTool, dragged, letGo, liftedPet, liftToSplit, pressed, takesDrops } from "./carry.ts";
import { number, sales } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { choose, type BagChoice } from "./forFight.ts";
import { slot, tabs } from "./frame.ts";
import { hint } from "./hover.ts";
import { GiftPick } from "./giftPick.ts";
import { openPetPlaces } from "./petPlaces.ts";
import { petTip } from "./tips.ts";
import { QUALITIES, see, type Seen } from "./itemView.ts";
import { petLink } from "./nameInChat.ts";
import { at, dropWindow, originalWindow, showWindow, tick } from "./original.ts";
import dropHand from "./original/drop.webp";
import lockHand from "./original/lock.webp";
import splitHand from "./original/split.webp";
import useHand from "./original/use.webp";

const SIZE = { width: 278, height: 550 };
const MONEY = ["moneyBind", "goldBind", "money", "gold"] as const;
/** What the original says when the mouse rests on the way to pay. */
const PAYS: Readonly<Record<Purse, string>> = {
  moneyBind: "Chọn chi trả bằng ngân phiếu: Vật phẩm sau khi mua bằng ngân phiếu sẽ bị khóa.", money: "Chọn chi trả bằng bạc: Vật phẩm sau khi mua bằng bạc sẽ không bị khóa.",
  goldBind: "Chọn chi trả bằng kim phiếu: Vật phẩm sau khi mua bằng kim phiếu sẽ bị khóa.", gold: "Chọn chi trả bằng vàng: Vật phẩm sau khi mua bằng vàng sẽ không bị khóa.",
};
/** Free gold and free silver have a lock on their coin. */
const LOCKS: Readonly<Partial<Record<Purse, Coin>>> = { gold: "gold", money: "money" };
const LOCK_HINTS: Readonly<Record<Coin, string>> = {
  gold: "Nhấp vào để khóa hoặc mở khóa vàng, dùng mật mã bảo vệ để mở khóa.", money: "Nhấp vào để khóa hoặc mở khóa bạc, dùng mật mã bảo vệ để mở khóa.",
};
const TOOLS = [["use", "Dùng"], ["drop", "Vứt bỏ"], ["split", "Tách"], ["repair", "Sửa"], ["lock", "Khóa"], ["sort", "Sắp xếp"]] as const;
const TOOL_PLACES = [21, 63, 104, 145, 184, 225];
/** Left and top of each kind of money. */
const MONEY_PLACES: readonly (readonly [number, number])[] = [[15, 0], [143, 0], [15, 25], [143, 25]];
type Tool = (typeof TOOLS)[number][0];
/** What the original says over the tools. Gear loses nothing here, so there is nothing to repair. */
const TOOL_HINTS: Readonly<Record<Tool, string>> = {
  use: "Sử dụng: Nhấp vào biểu tượng rồi nhấp vào vật phẩm trong túi đồ để sử dụng", drop: "Vứt bỏ: Nhấp vào biểu tượng rồi nhấp vào vật phẩm trong túi đồ để vứt bỏ",
  split: "Tách rời: Nhấp vào biểu tượng rồi nhấp vào vật phẩm trong túi đồ để tách rời", repair: "Sửa chữa: Đồ ở đây không hao độ bền nên không cần sửa.",
  lock: "Khóa: Nhấp vào biểu tượng rồi nhấp vào vật phẩm trong túi đồ để tiến hành khóa vật phẩm, thao tác này có thể sẽ làm cho vật phẩm xuất hiện thuộc tính mới",
  sort: "Sắp xếp: Sau khi nhấn vào biểu tượng, hệ thống sẽ sắp xếp túi đồ của bạn theo thứ tự, thời gian sắp xếp là 30 giây",
};
/** All heads of pages stand in two rows, as Phan asked on 30 Dec 2026. At least twenty pages of pets show, more when the player has room for more. */
const [PET_TABS, PET_PLACES] = [20, 18];
/** What hangs on the mouse. */
const HANDS: Readonly<Partial<Record<Tool, string>>> = { use: useHand, drop: dropHand, split: splitHand, lock: lockHand };

const roomOf = ({ self }: Session): string => `${String(self.bagSlotNum)} ${String(self.petMaxNum)}`;

export class BagPanel {
  private box: HTMLElement | undefined;
  private pages: readonly Page[] = [];
  private grids: readonly HTMLElement[] = [];
  private readonly money = make("div", "bag-money");
  private readonly tools = make("div", "bag-tools");
  private readonly petHeads = make("div", "tabs pet-heads");
  private readonly petPlaces = make("div", "slots pet-places");
  private bagHeads: readonly Element[] = [];
  private room = "";
  private page = 0;
  private petPage = 0;
  private tool: { readonly name: Tool; readonly pet?: number } | undefined;
  /** What a shop pays for each thing, while one is open. */
  private paid: Sales | undefined;
  private selling = false;
  private choice: BagChoice | undefined;
  private turn = 0;
  private readonly deeds: BagDeeds;
  private readonly drawMoney = (): void => this.money.replaceChildren(...MONEY.map((key, index) => at(this.purse(key), ...MONEY_PLACES[index]!, 120, 20)));
  /** The numbers of the player come often; the places are drawn again only when more of them are open. */
  private readonly drawSelf = (): void => { this.drawMoney(); if (this.room !== roomOf(this.session)) this.openRoom(); };
  private readonly draw = (): void => { void this.drawPage().catch((error: unknown) => this.tell(wordsOf(error))); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.deeds = new BagDeeds(session, ui, tell);
    const gifts = new GiftPick(session, ui, tell);
    session.onChoices = (choices) => void gifts.open(choices).catch((error: unknown) => tell(wordsOf(error)));
  }

  get isOpen(): boolean { return this.box !== undefined; }
  toggle(): void { if (this.box) this.close(); else this.show(); }
  /** Opens the bag, or brings it to the front, beside the window it is used with. */
  show(partner?: HTMLElement): void {
    if (this.box) return showWindow(this.ui, this.box, partner);
    this.pages = pagesOf(this.session.self);
    this.grids = this.pages.map(({ name }) => { const grid = at(make("div", "slots"), 11, 6); grid.dataset.page = name; return grid; });
    [this.page, this.petPage] = [0, 0];
    const heads = tabs(this.pages.map(({ name }, index) => ({ name, body: this.grids[index]!, shown: () => { this.page = index; if (this.box) this.draw(); } })));
    this.takeDrops(heads);
    const row = heads.firstElementChild as HTMLElement;
    this.bagHeads = [...row.children];
    row.classList.add("bag-heads");
    this.box = originalWindow("Túi đồ", SIZE, () => this.close(), at(row, 15, 40, 248), at(make("div", "well", ...this.grids), 15, 80, 248, 200),
      at(this.petHeads, 15, 283, 248), at(make("div", "well", at(this.petPlaces, 11, 3)), 15, 323, 248, 120), at(this.tools, 0, 447), at(this.money, 0, 485));
    this.box.classList.add("bag");
    this.box.classList.toggle("in-fight", this.choice !== undefined);
    this.session.thingsChanged.add(this.draw);
    this.session.petsChanged.add(this.draw);
    this.session.selfChanged.add(this.drawSelf);
    this.drawMoney();
    this.drawTools();
    this.openRoom();
    showWindow(this.ui, this.box, partner);
  }
  /** Shows which pages of the bag and which pet places are open. */
  private openRoom(): void {
    this.room = roomOf(this.session);
    this.pages = pagesOf(this.session.self);
    this.bagHeads.forEach((head, index) => { head.classList.toggle("shut", !this.pages[index]!.open); });
    this.draw();
  }
  /** The bag buttons beside the faces and in the pet window open it with the hand of the tool "use" on the mouse, for the character or for that pet. */
  showToUse(pet?: number, partner?: HTMLElement): void {
    this.show(partner);
    if (!this.choice) this.arm("use", pet);
  }
  close(): void {
    this.turn += 1;
    letGo();
    this.session.thingsChanged.delete(this.draw);
    this.session.petsChanged.delete(this.draw);
    this.session.selfChanged.delete(this.drawSelf);
    dropWindow(this.box);
    this.box = undefined;
    const { choice } = this;
    this.choice = undefined;
    choice?.away();
  }
  /** In a fight a press chooses a thing, or a pet, for this turn. Nothing else is done to the bag then. */
  serveFight(choice: BagChoice): void {
    this.leaveFight();
    this.close();
    this.choice = choice;
    this.show();
  }
  leaveFight(): void {
    if (!this.choice) return;
    this.choice = undefined;
    this.close();
  }
  /** While the shop of a person is open, things are sold instead of used. */
  sell(on: boolean): void {
    this.selling = on;
    if (!on) { if (this.box) this.draw(); return; }
    sales().then((paid) => { this.paid = paid; if (this.box) this.draw(); }).catch((error: unknown) => this.tell(wordsOf(error)));
  }

  private purse(key: Purse): HTMLElement {
    const { session } = this;
    const name = PURSES[key]!;
    const one = tick("", session.pay.silver === key || session.pay.gold === key, () => void attempt(session, this.tell, session.payWith(key).then(this.drawMoney), "Chưa đổi được cách trả."));
    one.ariaLabel = `Trả bằng ${name}`;
    hint(one, PAYS[key]);
    const lock = LOCKS[key];
    return make("p", "", at(lock ? this.lockOn(lock) : Object.assign(make("i", `coin ${key}`), { title: name }), 0, 3), at(Object.assign(make("b", "field", number.format(Number(session.self[key] ?? 0))), { title: name }), 22, 1, 85, 18), at(one, 106, 2));
  }
  /** The coin is the lock, as in the original: a press opens it with the second password or shuts it again. */
  private lockOn(coin: Coin): HTMLElement {
    const { lock } = this.session;
    const isShut = lock.isShut(coin);
    const press = Object.assign(make("button", `coin ${coin} ${isShut ? "shut" : "open"}`), { type: "button", ariaLabel: `${isShut ? "Mở khóa" : "Khóa"} ${PURSES[coin]!}` } as const);
    press.addEventListener("click", () => { if (lock.isShut(coin)) void attempt(this.session, this.tell, lock.open(coin), "Chưa mở khóa được."); else lock.close(coin); });
    return hint(press, LOCK_HINTS[coin]);
  }
  /** A tool hangs on the mouse until the thing it is meant for is pressed. */
  private drawTools(): void {
    this.tools.replaceChildren(...TOOLS.map(([tool, name], index) => {
      const press = Object.assign(make("button", tool), { type: "button", ariaLabel: name, ariaPressed: String(this.tool?.name === tool) } as const);
      hint(press, TOOL_HINTS[tool]);
      press.disabled = this.choice !== undefined;
      press.addEventListener("click", () => {
        if (tool === "sort") return this.deeds.sort();
        if (tool === "repair") return this.tell("Đồ ở đây không hao độ bền nên không cần sửa.");
        if (this.tool?.name === tool) letGo(); else this.arm(tool);
      });
      return at(press, TOOL_PLACES[index]!, 0, 32, 32);
    }));
  }
  private arm(name: Tool, pet?: number): void {
    armTool(HANDS[name] ?? useHand, () => { this.tool = undefined; this.drawTools(); });
    this.tool = pet === undefined ? { name } : { name, pet };
    this.drawTools();
  }
  private work({ name, pet }: { readonly name: Tool; readonly pet?: number }, thing: Owned, picture: string): void {
    if (name === "drop") return this.deeds.drop(thing);
    if (name === "lock") return this.deeds.lock(thing);
    if (name === "split") return thing.count > 1 ? liftToSplit({ place: thing.place, picture }) : this.tell("Món này chỉ có một, không tách được.");
    if (pet === undefined) this.deeds.use(thing); else this.deeds.useOnPet(thing, pet);
  }

  private async drawPage(): Promise<void> {
    const turn = ++this.turn;
    const { places, open } = this.pages[this.page]!;
    const here = new Set(places);
    const things = [...this.session.things.values()];
    const seen = new Map((await Promise.all(things.filter((one) => here.has(one.place)).map(see))).map((one) => [one.thing.id, one]));
    if (turn !== this.turn || !this.box) return;
    const byPlace = new Map([...seen.values()].map((one) => [one.thing.place, one]));
    const grid = this.grids[this.page]!;
    const focused = grid.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.place : undefined;
    grid.replaceChildren(...places.map((place) => this.place(place, byPlace.get(place), open)));
    if (focused) grid.querySelector<HTMLElement>(`[data-place="${focused}"]`)?.focus({ preventScroll: true });
    this.drawPets();
  }
  private place(place: number, here: Seen | undefined, open: boolean): HTMLElement {
    if (!here && !open) return slot("locked", this.choice ? undefined : () => void openPage(this.session, this.ui, this.tell).catch((error: unknown) => this.tell(wordsOf(error))));
    /** A disabled place would take no drops. */
    const element = slot(here?.item, here ? (event) => this.press(here, event) : () => undefined);
    element.dataset.place = String(place);
    if (!here) { element.tabIndex = this.choice ? -1 : 0; return element; }
    element.classList.toggle("unwanted", this.selling && this.paid !== undefined && this.paidFor(here.thing) === 0);
    if (this.choice) { element.classList.toggle("unwanted", this.choice.of !== "things" || this.choice.why(here.thing) !== undefined); return element; }
    dragged(element, place);
    element.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      if ((event as PointerEvent).pointerType !== "touch") this.useNow(here.thing, event);
    });
    return element;
  }
  /** As in the original one press lifts a thing, two quick ones use it, and one with a tool in the hand works on it. */
  private press({ thing, item }: Seen, event: MouseEvent): void {
    if (this.choice) return this.choice.of === "things" ? choose(this.choice, thing, this.tell) : this.tell("Hãy chọn một pet ở phần dưới.");
    const { tool } = this;
    if (tool) { letGo(); event.stopPropagation(); return this.work(tool, thing, item.picture); }
    pressed({ place: thing.place, picture: item.picture }, () => this.useNow(thing, event));
  }
  /** Two quick presses or the right button: a window that takes things gets it, a shop buys it, else it is used, with Ctrl on the pet. */
  private useNow(thing: Owned, { ctrlKey, metaKey }: MouseEvent): void {
    const withKey = ctrlKey || metaKey;
    if (this.session.onTwice) return this.session.onTwice(thing);
    if (this.selling && this.paid) return this.deeds.sell(thing, this.paidFor(thing), withKey);
    if (withKey) this.deeds.useOnPet(thing); else this.deeds.use(thing);
  }

  private makePetHeads(count: number): void {
    this.petHeads.style.setProperty("--in-row", String(count / 2));
    this.petHeads.replaceChildren(...Array.from({ length: count }, (_, index) => {
      const head = Object.assign(make("button", "", String(index + 1)), { type: "button", ariaLabel: `Pet, trang ${index + 1}` } as const);
      head.dataset.pets = "";
      head.addEventListener("click", () => { this.petPage = index; this.draw(); });
      return head;
    }));
  }
  private drawPets(): void {
    const all = inOrder(this.session.pets);
    const open = Math.max(all.length, Number(this.session.self.petMaxNum ?? 0) || 0);
    const count = Math.max(PET_TABS, 2 * Math.ceil(open / PET_PLACES / 2));
    if (this.petHeads.childElementCount !== count) this.makePetHeads(count);
    [...this.petHeads.querySelectorAll("[data-pets]")].forEach((head, index) => {
      head.className = index * PET_PLACES < Math.max(1, open) ? "" : "shut";
      head.ariaSelected = String(index === this.petPage);
    });
    const first = this.petPage * PET_PLACES;
    this.petPlaces.replaceChildren(...Array.from({ length: PET_PLACES }, (_, index) => {
      const pet = all[first + index];
      if (!pet && first + index < open) return slot(undefined);
      if (!pet) return slot("locked", this.choice ? undefined : () => void openPetPlaces(this.session, this.ui, this.tell, first + index + 1).catch((error: unknown) => this.tell(wordsOf(error))));
      const picture = portraitOf(String(looksOf(pet).iconCode ?? "")) ?? "";
      const place = slot({ name: nameOf(pet), picture, quality: QUALITIES[shownRank(pet)]!, count: 1, link: petLink(pet) }, () => {
        if (this.choice) return this.choice.of === "pets" ? choose(this.choice, pet, this.tell) : this.tell("Hãy chọn một vật phẩm ở phần trên.");
        pressed({ place: liftedPet(idOf(pet)), picture }, () => undefined);
      });
      if (!this.choice) dragged(place, liftedPet(idOf(pet)));
      place.classList.add("pet");
      place.classList.toggle("fights", isFighting(pet));
      if (this.choice) place.classList.toggle("unwanted", this.choice.of !== "pets" || this.choice.why(pet) !== undefined);
      hint(place, () => petTip(pet));
      return place;
    }));
  }
  private paidFor({ equipment, template, count }: Owned): number { return ((equipment ? this.paid?.e : this.paid?.i)?.[template] ?? 0) * count; }
  /** A thing can be dragged to a place or onto the head of another page. */
  private takeDrops(heads: DocumentFragment): void {
    const accept = (element: HTMLElement, take: (from: number, event: DragEvent) => void): void => takesDrops(element, (from, event) => {
      if (this.pages.some(({ places }) => places.includes(from)) || isWithin(from, Places.chest) || isWithin(from, Places.worn)) take(from, event);
    });
    heads.querySelectorAll<HTMLElement>("[role=tab]").forEach((head, index) => accept(head, (from) => this.run(this.session.moveToPage(from, index + 1), "Chưa chuyển được.")));
    for (const grid of this.grids) accept(grid, (from, { target, shiftKey }) => {
      const to = Number((target as Element).closest<HTMLElement>("[data-place]")?.dataset.place);
      if (!to || to === from) return;
      const things = [...this.session.things.values()];
      const thing = things.find(({ place }) => place === from);
      if (thing && from <= Places.worn[1]) return this.run(this.session.ask("equipOff", thing.id, to), "Chưa tháo được.");
      if (thing && thing.count > 1 && shiftKey && things.every(({ place }) => place !== to)) return this.deeds.splitTo(thing, to);
      this.run(this.session.moveThing(from, to), "Chưa chuyển được.");
    });
  }
  private run(asked: Promise<unknown>, failed: string): void { this.deeds.run(asked, failed); }
}
