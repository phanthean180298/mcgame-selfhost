/** The bag in the places of the original: nine pages, the pets below, the six tools and the money. Beside the shop of a person it sells. */
import "./bagPanel.css";
import { forPet, freePlace, hindrance, pagesOf, useOf, usesMany, type Choice, type Choices, type Page } from "../game/bag.ts";
import { Places, type Owned } from "../game/items.ts";
import { idOf, inOrder, isFighting, looksOf, nameOf, numbersOf, PetState, whyNotFight, type Pet } from "../game/pets.ts";
import { PURSES, type Purse, type Sales } from "../game/shop.ts";
import { portraitOf } from "../world/look.ts";
import type { Session } from "../game/session.ts";
import { LONGEST_NAME, REACHED, SPECIALS, type Special } from "../game/special.ts";
import { isTreasureMap } from "../game/treasure.ts";
import { askBox, askIn, attempt, choiceInput, countInput, nameInput, secondPassword } from "./ask.ts";
import { openPage } from "./bagPages.ts";
import { itemRow, number, roads, sales } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { choose, type BagChoice } from "./forFight.ts";
import { button, panel, slot, tabs } from "./frame.ts";
import { hint } from "./hover.ts";
import { petTip } from "./tips.ts";
import { explain, see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow, tick, tipOf } from "./original.ts";

const SIZE = { width: 278, height: 510 };
const MONEY = ["moneyBind", "goldBind", "money", "gold"] as const;
const TOOLS = [["use", "Dùng"], ["drop", "Vứt bỏ"], ["split", "Tách"], ["repair", "Sửa"], ["lock", "Khóa"], ["sort", "Sắp xếp"]] as const;
const TOOL_PLACES = [21, 63, 104, 145, 184, 225];
/** Left and top of each kind of money. */
const MONEY_PLACES: readonly (readonly [number, number])[] = [[15, 0], [143, 0], [15, 25], [143, 25]];
type Tool = (typeof TOOLS)[number][0];
const [PET_TABS, PET_PLACES] = [10, 18];
const SORT_WAIT = 30_000;
const TWICE = 400;
/** Things of this quality and above are sold only with the second password. */
const PRECIOUS = 3;

/** The tool "use" presses the first of these. */
const marked = (element: HTMLElement): HTMLElement => { element.dataset.use = ""; return element; };

export class BagPanel {
  private box: HTMLElement | undefined;
  private pages: readonly Page[] = [];
  private grids: readonly HTMLElement[] = [];
  private readonly about = make("div");
  private readonly money = make("div", "bag-money");
  private readonly tools = make("div", "bag-tools");
  private readonly petHeads = make("div", "tabs");
  private readonly petPlaces = make("div", "slots pet-places");
  private page = 0;
  private petPage = 0;
  private chosen = 0;
  private chosenPet = 0;
  private tool: Tool | undefined;
  /** What a shop pays for each thing, while one is open. */
  private paid: Sales | undefined;
  private selling = false;
  private choice: BagChoice | undefined;
  private treasure: import("./treasurePanel.ts").TreasurePanel | undefined;
  private side: import("./sideBag.ts").SideBagPanel | undefined;
  private turn = 0;
  private pressed = { id: 0, at: 0 };
  private sortedAt = -SORT_WAIT;
  private readonly drawMoney = (): void => this.money.replaceChildren(...MONEY.map((key, index) => at(this.purse(key), ...MONEY_PLACES[index]!, 120, 20)));
  private readonly draw = (): void => { void this.drawPage().catch((error: unknown) => this.tell(wordsOf(error))); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.onChoices = (choices) => this.offer(choices);
  }

  get isOpen(): boolean { return this.box !== undefined; }
  toggle(): void { if (this.box) this.close(); else this.show(); }
  /** Opens the bag, or brings it to the front. */
  show(): void {
    if (this.box) return showWindow(this.ui, this.box);
    this.pages = pagesOf(this.session.self);
    this.grids = this.pages.map(({ name }) => { const grid = at(make("div", "slots"), 11, 6); grid.dataset.page = name; return grid; });
    [this.page, this.chosen, this.petPage, this.chosenPet, this.tool] = [0, 0, 0, 0, undefined];
    const heads = tabs(this.pages.map(({ name }, index) => ({ name, body: this.grids[index]!, shown: () => { this.page = index; if (this.box) this.draw(); } })));
    this.takeDrops(heads);
    const row = heads.firstElementChild as HTMLElement;
    [...row.children].forEach((head, index) => { (head as HTMLElement).style.width = index < 7 ? "25px" : "38px"; head.classList.toggle("shut", !this.pages[index]!.open); });
    this.box = originalWindow("Túi đồ", SIZE, () => this.close(), at(row, 15, 40), at(make("div", "well", ...this.grids), 15, 60, 248, 200),
      at(this.petHeads, 16, 265), at(make("div", "well", at(this.petPlaces, 11, 3)), 15, 283, 248, 120), at(this.tools, 0, 407), at(this.money, 0, 445), this.handle());
    this.box.classList.add("bag");
    this.box.classList.toggle("in-fight", this.choice !== undefined);
    this.session.thingsChanged.add(this.draw);
    this.session.petsChanged.add(this.draw);
    this.session.selfChanged.add(this.drawMoney);
    this.drawMoney();
    this.drawTools();
    this.draw();
    showWindow(this.ui, this.box);
  }
  close(): void {
    this.turn += 1;
    this.session.thingsChanged.delete(this.draw);
    this.session.petsChanged.delete(this.draw);
    this.session.selfChanged.delete(this.drawMoney);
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

  /** The bar at the right edge opens the side bag. */
  private handle(): HTMLElement {
    const element = Object.assign(make("button", "handle"), { type: "button", title: "Túi tiện dụng", ariaLabel: "Túi tiện dụng" } as const);
    element.disabled = this.choice !== undefined;
    element.addEventListener("click", () => { void this.openSide().catch((error: unknown) => this.tell(wordsOf(error))); });
    return at(element, 262, 67, 12, 155);
  }
  private async openSide(): Promise<void> {
    const { SideBagPanel } = await import("./sideBag.ts");
    this.side ??= new SideBagPanel(this.session, this.ui, this.tell, () => this.session.things.get(this.chosen)?.place);
    this.side.toggle();
  }
  private purse(key: Purse): HTMLElement {
    const { session } = this;
    const name = PURSES[key]!;
    const one = tick("", session.pay.silver === key || session.pay.gold === key, () => void attempt(session, this.tell, session.payWith(key).then(this.drawMoney), "Chưa đổi được cách trả."));
    one.ariaLabel = one.title = `Trả bằng ${name}`;
    return make("p", "", at(Object.assign(make("i", `coin ${key}`), { title: name }), 0, 3), at(Object.assign(make("b", "field", number.format(Number(session.self[key] ?? 0))), { title: name }), 22, 1, 85, 18), at(one, 106, 2));
  }
  /** A tool works on the chosen thing, or waits for the next one that is pressed. */
  private drawTools(): void {
    this.tools.replaceChildren(...TOOLS.map(([tool, name], index) => {
      const press = Object.assign(make("button", tool), { type: "button", title: name, ariaLabel: name, ariaPressed: String(this.tool === tool) } as const);
      press.disabled = this.choice !== undefined;
      press.addEventListener("click", () => {
        if (tool === "sort") return this.sort();
        if (tool === "repair") return this.tell("Đồ ở đây không hao độ bền nên không cần sửa.");
        const thing = this.session.things.get(this.chosen);
        this.tool = thing || this.tool === tool ? undefined : tool;
        this.drawTools();
        if (thing) return this.work(tool, thing);
        if (this.tool) this.tell(`${name}: hãy chọn một món trong túi.`);
      });
      return at(press, TOOL_PLACES[index]!, 0, 32, 32);
    }));
  }
  private work(tool: Tool, thing: Owned): void {
    if (tool === "drop") return this.askDrop(thing);
    if (tool === "split") return thing.count > 1 ? this.askSplit(thing) : this.tell("Món này chỉ có một, không tách được.");
    if (tool === "lock") return thing.bound ? this.tell("Món này đã khóa.") : this.askLock(thing);
    const use = this.about.querySelector<HTMLElement>("[data-use]");
    if (use) use.click(); else this.tell("Không thể sử dụng vật phẩm này");
  }

  private async drawPage(): Promise<void> {
    const turn = ++this.turn;
    const { places, open } = this.pages[this.page]!;
    const here = new Set(places);
    const things = [...this.session.things.values()];
    const seen = new Map((await Promise.all(things.filter((one) => here.has(one.place) || one.id === this.chosen).map(see))).map((one) => [one.thing.id, one]));
    if (turn !== this.turn || !this.box) return;
    const byPlace = new Map([...seen.values()].map((one) => [one.thing.place, one]));
    const one = seen.get(this.chosen);
    const grid = this.grids[this.page]!;
    const focused = grid.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.place : undefined;
    grid.replaceChildren(...places.map((place) => this.place(place, byPlace.get(place), open, one)));
    if (focused) grid.querySelector<HTMLElement>(`[data-place="${focused}"]`)?.focus({ preventScroll: true });
    if (!one) this.chosen = 0;
    this.drawPets();
    const pet = this.session.pets.get(this.chosenPet);
    this.about.replaceChildren(...(one ? [this.selling && this.paid ? this.explainSale(one) : explain(one, ...this.actions(one))] : pet ? [this.explainPet(pet)] : []));
    tipOf(this.box!, one || pet ? this.about : undefined, this.box!.querySelector('.slot[aria-pressed="true"]'), () => { [this.chosen, this.chosenPet] = [0, 0]; this.draw(); });
  }
  private place(place: number, here: Seen | undefined, open: boolean, chosen: Seen | undefined): HTMLElement {
    if (!here && !open) return slot("locked", this.choice ? undefined : () => void openPage(this.session, this.ui, this.tell).catch((error: unknown) => this.tell(wordsOf(error))));
    const element = slot(here?.item, (event) => {
      if (here) this.press(here.thing, event);
      else if (chosen) this.run(this.session.moveThing(chosen.thing.place, place), "Chưa chuyển được.");
    });
    element.dataset.place = String(place);
    if (!here) { element.tabIndex = chosen ? 0 : -1; if (chosen) element.ariaLabel = "Chuyển vào ô trống này"; return element; }
    element.ariaPressed = String(here.thing.id === this.chosen);
    element.classList.toggle("unwanted", this.selling && this.paid !== undefined && this.paidFor(here.thing) === 0);
    if (this.choice) element.classList.toggle("unwanted", this.choice.of !== "things" || this.choice.why(here.thing) !== undefined);
    element.draggable = !this.choice;
    element.addEventListener("dragstart", (event) => event.dataTransfer?.setData("text/plain", String(place)));
    element.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      if ((event as PointerEvent).pointerType !== "touch" && !this.choice) this.useNow(here.thing, event);
    });
    return element;
  }
  /** One press shows a thing or puts it away, two quick ones use it as in the original, and sell it at once with Ctrl beside a shop. */
  private press(thing: Owned, event: MouseEvent): void {
    if (this.choice) return this.choice.of === "things" ? choose(this.choice, thing, this.tell) : this.tell("Hãy chọn một pet ở phần dưới.");
    if (event.shiftKey) return this.nameInChat(thing);
    const { id } = thing;
    const now = performance.now();
    const isSecond = this.pressed.id === id && now - this.pressed.at < TWICE;
    this.pressed = { id, at: isSecond ? 0 : now };
    const { tool } = this;
    if (isSecond && !tool) return this.useNow(thing, event);
    this.chosenPet = 0;
    this.chosen = !tool && this.chosen === id ? 0 : id;
    if (!tool) return this.draw();
    this.tool = undefined;
    this.drawTools();
    this.drawPage().then(() => this.work(tool, thing)).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  /** Two quick presses or the right button: a window that takes things gets it, else it is used, or sold with Ctrl beside a shop. */
  private useNow(thing: Owned, { ctrlKey, metaKey }: MouseEvent): void {
    if (this.session.onTwice) return this.session.onTwice(thing);
    [this.chosen, this.chosenPet, this.tool] = [thing.id, 0, undefined];
    this.drawTools();
    this.drawPage().then(() => {
      this.about.querySelector<HTMLElement>(this.selling && (ctrlKey || metaKey) ? "[data-sell]" : ".btn.main")?.click();
      if (this.selling && (ctrlKey || metaKey)) this.about.querySelector<HTMLElement>("[data-sure]")?.click();
    }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  /** Shift names the thing in the writing bar of the chat, which listens for this. */
  private nameInChat({ equipment, template }: Owned): void {
    itemRow(equipment, template).then((row) => { if (row) document.dispatchEvent(new CustomEvent("chat-link", { detail: { equipment, template, name: row[0] } })); }).catch((error: unknown) => this.tell(wordsOf(error)));
  }

  private drawPets(): void {
    const all = inOrder(this.session.pets);
    const open = Math.max(all.length, Number(this.session.self.petMaxNum ?? 0) || 0);
    this.petHeads.replaceChildren(...Array.from({ length: PET_TABS }, (_, index) => {
      const head = Object.assign(make("button", index * PET_PLACES < Math.max(1, open) ? "" : "shut", "Pet"), { type: "button", ariaLabel: `Pet, trang ${index + 1}`, ariaSelected: String(index === this.petPage) } as const);
      head.style.width = "25px";
      head.addEventListener("click", () => { [this.petPage, this.chosenPet] = [index, 0]; this.draw(); });
      return head;
    }));
    const first = this.petPage * PET_PLACES;
    this.petPlaces.replaceChildren(...Array.from({ length: PET_PLACES }, (_, index) => {
      const pet = all[first + index];
      if (!pet) return slot(first + index < open ? undefined : "locked");
      const place = slot({ name: nameOf(pet), picture: portraitOf(String(looksOf(pet).iconCode ?? "")) ?? "", quality: "common", count: 1 }, () => {
        if (this.choice) return this.choice.of === "pets" ? choose(this.choice, pet, this.tell) : this.tell("Hãy chọn một vật phẩm ở phần trên.");
        [this.chosen, this.chosenPet] = [0, this.chosenPet === idOf(pet) ? 0 : idOf(pet)];
        this.draw();
      });
      place.classList.add("pet");
      place.classList.toggle("fights", isFighting(pet));
      if (this.choice) place.classList.toggle("unwanted", this.choice.of !== "pets" || this.choice.why(pet) !== undefined);
      hint(place, () => petTip(pet));
      place.ariaPressed = String(idOf(pet) === this.chosenPet);
      return place;
    }));
  }
  private explainPet(pet: Pet): HTMLElement {
    const { session } = this;
    const level = Number(numbersOf(pet).level ?? pet.level ?? 0);
    const [fights, locked] = [isFighting(pet), Number(pet.binded ?? 0) > 0];
    const set = (state: number): void => { session.setPetState(idOf(pet), state).catch((error: unknown) => this.tell(wordsOf(error))); };
    const fight = (): void => {
      const reason = whyNotFight(pet, Number(session.self.level ?? 0));
      if (reason) return this.tell(reason);
      if (locked) return set(PetState.fight);
      this.askYes("Cho đấu thì pet sẽ bị khóa.", () => set(PetState.fight));
    };
    return make("section", "about-item", make("h3", "", nameOf(pet)), make("p", "soft", `Cấp ${level}${fights ? " · Đang đấu" : ""}${locked ? " · Đã khóa" : ""}`),
      make("div", "row", fights ? button("Cho nghỉ", "main", () => set(PetState.rest)) : button("Cho đấu", "main", fight)));
  }
  private paidFor({ equipment, template, count }: Owned): number { return ((equipment ? this.paid?.e : this.paid?.i)?.[template] ?? 0) * count; }
  private explainSale(one: Seen): HTMLElement {
    const { thing, row } = one;
    const paid = this.paidFor(thing);
    if (paid === 0) { const words = explain(one); words.append(make("p", "price short", "Cửa hàng không mua món này.")); return words; }
    const send = (second?: string): void => { void attempt(this.session, this.tell, this.session.sell(thing.id, second), "Chưa bán được."); };
    const press = button("Bán", "main", () => {
      if (row[4] < PRECIOUS) { this.askYes("Xác nhận bán vật phẩm này?", () => send()); this.about.querySelector<HTMLElement>(".btn.main")!.dataset.sure = ""; return; }
      const word = secondPassword();
      this.ask("Bán", [make("p", "", "Món quý cần mật khẩu cấp 2 để bán."), word], () => send(word.value));
    });
    press.dataset.sell = "";
    const words = explain(one, press);
    words.querySelector(".row")!.before(make("p", "price", `Bán được ${number.format(paid)} ${thing.bound ? "N.phiếu" : "Bạc"}`));
    return words;
  }
  /** A thing can be dragged to a place or onto the head of another page. */
  private takeDrops(heads: DocumentFragment): void {
    const accept = (element: HTMLElement, take: (from: number, event: DragEvent) => void): void => {
      element.addEventListener("dragover", (event) => event.preventDefault());
      element.addEventListener("drop", (event) => {
        event.preventDefault();
        const from = Number(event.dataTransfer?.getData("text/plain"));
        const isFrom = (kind: readonly [number, number]): boolean => from >= kind[0] && from <= kind[1];
        if (this.pages.some(({ places }) => places.includes(from)) || isFrom(Places.chest) || isFrom(Places.worn)) take(from, event);
      });
    };
    heads.querySelectorAll<HTMLElement>("[role=tab]").forEach((head, index) => accept(head, (from) => this.run(this.session.moveToPage(from, index + 1), "Chưa chuyển được.")));
    for (const grid of this.grids) accept(grid, (from, { target, shiftKey }) => {
      const to = Number((target as Element).closest<HTMLElement>("[data-place]")?.dataset.place);
      if (!to || to === from) return;
      const things = [...this.session.things.values()];
      const thing = things.find(({ place }) => place === from);
      if (thing && from <= Places.worn[1]) return this.run(this.session.ask("equipOff", thing.id, to), "Chưa tháo được.");
      if (thing && thing.count > 1 && (shiftKey || this.tool === "split") && things.every(({ place }) => place !== to)) return this.splitTo(thing, to);
      this.run(this.session.moveThing(from, to), "Chưa chuyển được.");
    });
  }

  private actions(one: Seen): readonly HTMLElement[] {
    const { thing, row } = one;
    const { session } = this;
    const use = useOf(thing, row[6], row[7]);
    const using = (count: number, onPet: boolean): void => this.run(session.use(thing.id, count, onPet), "Chưa dùng được vật phẩm này.");
    const press = (): void => {
      const stop = hindrance(session.self, row[3], row[5]);
      if (stop) return this.tell(stop);
      if (isTreasureMap(thing)) return void this.openTreasure(thing).catch((error: unknown) => this.tell(wordsOf(error)));
      if (use === "wear") return this.run(session.wear(thing.id), "Chưa mặc được.");
      if (use === "missing") return this.tell("Cách dùng món này chưa có trong bản mới.");
      if (use === "many") return this.askCount("Dùng", thing.count, thing.count, (count) => using(count, false));
      if (use === "special") return void this.askSpecial(SPECIALS.get(thing.template)!, thing.count).catch((error: unknown) => this.tell(wordsOf(error)));
      if (use === "ask") return this.askYes("Tẩy điểm?", () => using(1, false));
      if (use === "one") return using(1, false);
      this.run(session.useSpecial(use === "target" ? "itemToTarget" : use === "invitation" ? "useWeddingBag" : "useRedBag", thing.id), "Chưa dùng được vật phẩm này.");
    };
    const forThePet = (): void => {
      if (row[9] !== undefined) return this.tell("Sách này được học trong cửa sổ Pet, trang kỹ năng.");
      if (!session.pet) return this.tell("Hiện không có pet đang trong trạng thái chiến đấu.");
      if (usesMany(thing)) return this.askCount("Dùng cho pet", 1, thing.count, (count) => using(count, true));
      using(1, true);
    };
    return [
      ...(use ? [marked(button(use === "wear" ? "Mặc" : "Dùng", "main", press))] : []),
      ...(forPet(row[6]) ? [marked(button("Dùng cho pet", use ? "plain" : "main", forThePet))] : []),
      ...(thing.count > 1 ? [button("Tách", "plain", () => this.askSplit(thing))] : []),
      ...(thing.bound ? [] : [button("Khóa", "plain", () => this.askLock(thing))]),
      button("Vứt bỏ", "plain", () => this.askDrop(thing)),
    ];
  }
  private async openTreasure(map: Owned): Promise<void> {
    const { TreasurePanel } = await import("./treasurePanel.ts");
    this.treasure ??= new TreasurePanel(this.session, this.ui, this.tell);
    await this.treasure.use(map);
  }
  /** The things that want a name, a map or a yes first. */
  private async askSpecial({ asks, call, words, args, many }: Special, most: number): Promise<void> {
    const failed = "Chưa dùng được vật phẩm này.";
    if (asks === "sure") return this.askYes(words, () => this.run(this.session.ask(call, ...args("", 1)), failed));
    const answer = asks === "name" ? nameInput(LONGEST_NAME) : choiceInput(words, await this.reached());
    const count = countInput(1, most);
    const more = many && most > 1 ? [make("p", "", `Số lượng (tối đa ${most})`), count] : [];
    this.ask("Dùng", [make("p", "", words), answer, ...more], () => { this.draw(); this.run(this.session.ask(call, ...args(answer.value, more.length > 0 ? count.valueAsNumber : 1)), failed); });
  }
  private async reached(): Promise<readonly (readonly [string, string])[]> {
    const { names } = await roads();
    return REACHED.flatMap((id) => (names[id] ? [[String(id), names[id]] as const] : []));
  }
  private splitTo(thing: Owned, to: number): void {
    [this.chosen, this.chosenPet, this.tool] = [thing.id, 0, undefined];
    this.drawTools();
    this.drawPage().then(() => this.askCount("Tách", 1, thing.count - 1, (count) => this.run(this.session.split(thing.place, to, count), "Chưa tách được."))).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private askSplit(thing: Owned): void { this.askCount("Tách", 1, thing.count - 1, (count) => this.split(thing, count)); }
  private askLock(thing: Owned): void { this.askYes("Khóa rồi không giao dịch được.", () => this.run(this.session.bind(thing.id), "Chưa khóa được.")); }
  private split(thing: Owned, count: number): void {
    const to = freePlace(this.session.things, this.pages, thing.place);
    if (to === undefined) return this.tell("Bạn không có đủ chỗ trống trong túi đồ!");
    this.run(this.session.split(thing.place, to, count), "Chưa tách được.");
  }
  private sort(): void {
    const left = Math.ceil((this.sortedAt + SORT_WAIT - performance.now()) / 1000);
    if (left > 0) return this.tell(`Hãy đợi ${left} giây nữa rồi sắp xếp.`);
    askBox(this.ui, "Sắp xếp", "Xác nhận sắp xếp túi đồ?", "Sắp xếp", () => {
      this.sortedAt = performance.now();
      this.run(this.session.sortBag(), "Chưa sắp xếp được.");
    });
  }

  private ask(yes: string, words: readonly HTMLElement[], done: () => void): void { askIn(this.about, yes, words, this.draw, done); }
  private askYes(words: string, done: () => void): void { this.ask("Đồng ý", [make("p", "", words)], () => { this.draw(); done(); }); }
  private askCount(verb: string, first: number, most: number, done: (count: number) => void): void {
    const count = countInput(first, most);
    this.ask(verb, [make("p", "", `Số lượng (tối đa ${most})`), count], () => { this.draw(); done(count.valueAsNumber); });
  }
  /** Throwing away is asked for with the second password, as in the original. */
  private askDrop(thing: Owned): void {
    const word = secondPassword();
    this.ask("Vứt bỏ", [make("p", "", "Vứt rồi không lấy lại được."), word], () => this.run(this.session.drop(thing.id, word.value), "Chưa vứt được. Hãy xem lại mật khẩu cấp 2."));
  }
  private run(asked: Promise<unknown>, failed: string): void { void attempt(this.session, this.tell, asked, failed); }

  /** A bag with choices: one thing is picked at a time until nothing more may be taken. */
  private offer({ bag, picks, list }: Choices): void {
    this.ui.querySelector(".choices")?.remove();
    const places = make("div", "slots well");
    const words = make("p", "", `Chọn ${picks} món.`);
    const box = panel("Chọn quà", () => box.remove(), words, places);
    box.classList.add("choices", "window");
    const draw = async (left: readonly Choice[], more: number): Promise<void> => {
      words.textContent = `Chọn ${more} món.`;
      places.replaceChildren(...(await Promise.all(left.map(async (choice) => {
        const row = choice.pet ? undefined : await itemRow(choice.equipment, choice.template);
        const name = row?.[0] ?? `Pet ${choice.template}`;
        const press = button("", "plain", () => {
          places.inert = true;
          this.session.pick(bag, choice.at).then((again) => (again ? draw(left.filter((other) => other !== choice), more - 1) : box.remove()))
            .catch((error: unknown) => this.tell(wordsOf(error))).finally(() => { places.inert = false; });
        });
        const picture = Object.assign(make("img"), { src: row?.[1] ? `/art/icons/${row[1]}` : "", alt: "", width: 40, height: 40 });
        press.append(...(row?.[1] ? [picture] : []), `${name}${choice.count > 1 ? ` x${choice.count}` : ""}`);
        return press;
      }))));
    };
    draw(list, picks).then(() => { this.ui.append(box); box.querySelector<HTMLElement>(".close")!.focus({ preventScroll: true }); }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
}
