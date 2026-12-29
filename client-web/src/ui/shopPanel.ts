/** The shops in the places of the original: the big one with its tabs, and the one of a person, which stands beside the bag because things are sold from there. */
import "./shopPanel.css";
import type { Owned } from "../game/items.ts";
import { leftOf, type DonateGood, type Donates } from "../game/donate.ts";
import { LivePrices } from "../game/livePrices.ts";
import type { Session } from "../game/session.ts";
import { costOf, GOLD, isSold, PURSES, purseOf, SILVER, type Good, type Purse, type Shops } from "../game/shop.ts";
import { attempt } from "./ask.ts";
import { CartPanel } from "./cartPanel.ts";
import { number, shops } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { fill, line, press as pressAt } from "./exact.ts";
import { button } from "./frame.ts";
import { hint } from "./hover.ts";
import { see, type Seen } from "./itemView.ts";
import { sampleOf as giftOf } from "./exchangePanel.ts";
import { askNumber, closeNumber } from "./numberBox.ts";
import { at, dropWindow, originalWindow, pager, showWindow, tick } from "./original.ts";

/** The bag, as far as the shop of a person needs it. */
export interface Seller { sell(on: boolean): void; readonly isOpen: boolean; show(partner?: HTMLElement): void }
interface Offer { readonly good: Good; readonly seen: Seen }
interface Gift { readonly good: DonateGood; readonly seen: Seen }
const TOP = ["Pet", "Skill", "Quý", "Thời trang", "Vật phẩm bay", "Ng.liệu", "B.thạch", "Sách"];
/** The page of the donate shop, in the place of the old page of bonus points. It shows only while donate is open. */
const DONATE = "Donate";
const SEARCH = "Dò tìm";
const SIDE = ["Hot", "Sale", "New", "Limit", SEARCH];
/** The words of the original stand one letter below the other. */
const SIDE_WORDS = [["H\no\nt", 17], ["S\na\nl\ne", 17], ["N\ne\nw", 18], ["Li\nmit", 25], ["Dò\ntìm", 25]] as const;
const NOTES = ["Các vật phẩm bán trong shop đều có thể có được khi chơi game", "Vật phẩm mua bằng kim phiếu sẽ bị khóa"];
const NOTE_TIME = 5000;
const TOP_WIDTH = 51;
interface Shape { readonly width: number; readonly height: number; readonly across: number; readonly down: number }
const [BIG, SMALL]: readonly [Shape, Shape] = [{ width: 575, height: 405, across: 4, down: 5 }, { width: 460, height: 310, across: 3, down: 4 }];
/** Without room for the bag beside it, the small shop shows the money itself. */
const SMALL_ALONE: Shape = { ...SMALL, height: 324 };
/** On an upright phone the originals would be too small to read: the same parts, with two goods beside each other. */
const [BIG_UPRIGHT, SMALL_UPRIGHT]: readonly [Shape, Shape] = [{ width: 320, height: 566, across: 2, down: 7 }, { width: 300, height: 362, across: 2, down: 4 }];
const UPRIGHT = "(max-width: 560px)";
const [STEP_X, STEP_Y] = [128, 47];
const TWICE = 400;
/** Part of what the server says when a price is no longer the one shown. */
const CHANGED = "giá vừa thay đổi";
/** Where both windows fit side by side, the bag opens together with the shop, as in the original. */
const ROOM_FOR_TWO = "(min-width: 780px) and (min-height: 526px)";
/** A thing on sale looks like an owned one that lies nowhere. */
const sampleOf = ([, equipment, template, , , color, bonuses, prefix = 0]: Good): Owned => ({ id: 0, equipment: equipment === 1, template, place: 0, count: 1, color, stars: 0, prefix, bound: false, bonuses });
const uniqueOf = (goods: readonly Good[]): readonly Good[] => [...new Map(goods.map((good) => [good[0], good])).values()];
const plainOf = (words: string): string => words.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

export class ShopPanel {
  private box: HTMLElement | undefined;
  private shop = 0;
  private pages: ReadonlyMap<string, readonly Good[]> = new Map();
  private currencies: Shops["currencies"] = {};
  private tab = "";
  private page = 0;
  private chosen: Offer | undefined;
  private chosenGift: Gift | undefined;
  private pressed = { good: 0, at: 0 };
  private turn = 0;
  private readonly goods = make("div", "goods");
  private readonly money = make("div", "shop-money");
  private readonly turner = pager((step) => { this.page += step; this.draw(); });
  private readonly word = Object.assign(make("input"), { type: "search", ariaLabel: "Tên vật phẩm", placeholder: "Tên vật phẩm", autocomplete: "off" } as const);
  private shape = BIG;
  private noteTurns = 0;
  private readonly cart: CartPanel;
  private readonly live: LivePrices;
  private readonly draw = (): void => { void this.drawPage().catch((error: unknown) => this.tell(wordsOf(error))); };
  private readonly drawMoney = (): void => { this.money.replaceChildren(...this.purses()); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly bag: Seller, private readonly donates: Donates, private readonly exchange: () => void) {
    donates.changed.add(() => { if (this.box && this.big) { this.drawDonate(); this.drawMoney(); if (this.tab === DONATE) this.draw(); } });
    this.word.addEventListener("input", () => this.show(SEARCH));
    this.live = new LivePrices(session);
    this.cart = new CartPanel(session, ui, tell, this.live);
    session.listen("onRedMsg", (words) => { if (this.box && String(words).includes(CHANGED)) { this.live.forget(); this.draw(); } });
  }

  private get big(): boolean { return this.shop === 0; }
  toggleBig(): void {
    if (this.box && this.big) return this.close();
    this.start(0);
  }
  /** The shop of a person. */
  open(shop: number): void { this.start(shop); }
  close(): void {
    this.turn += 1;
    clearInterval(this.noteTurns);
    this.session.selfChanged.delete(this.drawMoney);
    if (this.box && !this.big) this.bag.sell(false);
    if (this.box) closeNumber();
    dropWindow(this.box);
    this.box = undefined;
  }

  private start(shop: number): void {
    this.close();
    const turn = this.turn;
    shops().then((all) => {
      if (turn !== this.turn) return;
      [this.shop, this.currencies] = [shop, all.currencies];
      const big = all.big.map(([name, list]) => [name, list.filter(isSold)] as const).filter(([, list]) => list.length > 0);
      this.pages = shop === 0 ? new Map([...big, [SEARCH, uniqueOf(big.flatMap(([, list]) => list))]]) : new Map([["", (all.people[shop] ?? []).filter(isSold)]]);
      this.word.value = "";
      const upright = matchMedia(UPRIGHT).matches;
      this.shape = shop === 0 ? (upright ? BIG_UPRIGHT : BIG) : upright ? SMALL_UPRIGHT : SMALL;
      this.box = shop === 0 ? this.bigWindow() : this.smallWindow();
      this.box.classList.add("shop");
      showWindow(this.ui, this.box);
      if (shop > 0) { this.bag.sell(true); if (matchMedia(ROOM_FOR_TWO).matches) this.bag.show(this.box); }
      this.session.selfChanged.add(this.drawMoney);
      this.show(shop === 0 ? "Hot" : "");
      if (shop !== 0) return;
      this.drawDonate();
      this.donates.load().catch((error: unknown) => console.warn("The donate shop could not be asked for.", error));
    }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private bigWindow(): HTMLElement {
    const cart = make("div", "tabs", Object.assign(button("Xe hàng", "plain", () => this.cart.toggle()), { className: "" }));
    const find = button("Dò tìm", "main", () => { this.show(SEARCH); this.word.focus(); });
    const load = button("Nạp", "main", this.exchange);
    if (this.shape === BIG_UPRIGHT) {
      const note = make("p", "soft", NOTES[0]!);
      const heads = this.heads([...TOP, DONATE], "");
      heads.append(...cart.children);
      return originalWindow("Shop", BIG_UPRIGHT, () => this.close(), at(heads, 36, 38, 270), at(this.heads(SIDE, "side"), 8, 94), at(make("div", "well", at(this.goods, 12, 9), at(this.turner.view, 60, 341)), 35, 84, 272, 374),
        at(this.word, 14, 464, 82), at(find, 100, 464, 62), at(load, 14, 495, 62), at(this.buyButton("main"), 100, 495, 62), at(note, 30, 525, 262), at(this.money, 170, 465, 140));
    }
    const note = line(NOTES[1]!, [128, 370, 290, 20], { align: "center" });
    let shown = 1;
    this.noteTurns = window.setInterval(() => { shown = 1 - shown; fill(note, NOTES[shown]!, 290); }, NOTE_TIME);
    const top = this.heads([...TOP, DONATE], "exact");
    for (const head of top.children) fill(head as HTMLElement, head.textContent!, TOP_WIDTH);
    cart.classList.add("exact");
    const side = this.heads(SIDE, "side letters");
    SIDE_WORDS.forEach(([words, width], index) => { const head = side.children[index] as HTMLElement; head.textContent = words; head.ariaLabel = SIDE[index]!; head.style.width = `${width}px`; });
    return originalWindow("Shop", BIG, () => this.close(), at(top, 45, 40, 459), at(cart, 503, 40, 53), at(make("div", "well", at(this.goods, 10, 10), at(this.turner.view, 188, 241)), 35, 60, 525, 270),
      at(side, 15, 70), at(this.word, 35, 337, 157, 26), at(find, 200, 337, 60, 26), at(load, 268, 338, 60), at(this.buyButton("main"), 336, 338, 60), note, at(this.money, 420, 330, 125));
  }
  private smallWindow(): HTMLElement {
    const hand = matchMedia("(hover: none)").matches;
    const note = make("p", "soft", hand ? "Nhấn Bán rồi chọn món trong túi đồ" : "Giữ Ctrl rồi nhấp đôi vào vật phẩm để bán trực tiếp");
    const sell = button("Bán", "pay", () => this.bag.show());
    if (this.shape === SMALL_UPRIGHT) return originalWindow("Shop", SMALL_UPRIGHT, () => this.close(), at(make("div", "well", at(this.goods, 11, 8), at(this.turner.view, 60, 204)), 15, 40, 270, 230),
      at(note, 22, 278, 160), at(this.buyButton("pay"), 186, 281, 46), at(sell, 238, 281, 46), at(this.money, 70, 312, 172));
    const well = at(make("div", "well", at(this.goods, 27, 8), at(this.turner.view, 140, 204)), 15, 40, 430, 230);
    if (!matchMedia(ROOM_FOR_TWO).matches) return originalWindow("Shop", SMALL_ALONE, () => this.close(), well, at(note, 15, 273, 150), at(this.buyButton("pay"), 172, 276, 46), at(sell, 222, 276, 46), at(this.money, 276, 270, 172));
    /** The money stands in the bag beside it. */
    const repair = (words: string, left: number, width: number): HTMLElement => pressAt(words, [left, 275, width, 19], "pay", () => this.tell("Đồ ở đây không hao độ bền nên không cần sửa."));
    return originalWindow("Shop", SMALL, () => this.close(), well, line(note.textContent!, [15, 275, 173, 20]),
      pressAt("Mua", [196, 275, 38, 19], "pay", () => this.buyChosen()), repair("Sửa", 242, 38), repair("Sửa hết", 288, 61), repair("Sửa hết (pet)", 357, 89));
  }
  private buyButton(kind: "main" | "pay"): HTMLElement {
    return button("Mua", kind, () => this.buyChosen());
  }
  private drawDonate(): void {
    const head = this.box?.querySelector<HTMLElement>(`[data-tab="${DONATE}"]`);
    if (head) head.hidden = !this.donates.state.enabled;
    if (this.tab === DONATE && !this.donates.state.enabled) this.show("Hot");
  }
  private buyChosen(): void {
    if (this.chosenGift) return this.askGift(this.chosenGift);
    if (this.chosen) this.askHowMany(this.chosen); else this.tell("Hãy chọn món đồ muốn mua.");
  }
  private heads(names: readonly string[], kind: string): HTMLElement {
    const row = make("div", `tabs ${kind}`, ...names.map((name) => {
      const head = Object.assign(make("button", "", name), { type: "button", role: "tab" } as const);
      head.dataset.tab = name;
      head.addEventListener("click", () => this.show(name));
      return head;
    }));
    row.role = "tablist";
    return row;
  }
  private show(tab: string): void {
    [this.tab, this.page] = [tab, 0];
    for (const head of this.box?.querySelectorAll<HTMLElement>("[role=tab]") ?? []) head.ariaSelected = String(head.dataset.tab === tab);
    this.drawMoney();
    this.draw();
  }

  private async drawPage(): Promise<void> {
    if (this.tab === DONATE) return this.drawGifts();
    const turn = ++this.turn;
    const { across, down } = this.shape;
    const packed = this.pages.get(this.tab) ?? [];
    const all = this.tab === SEARCH ? packed : await this.live.of(packed);
    const word = this.tab === SEARCH ? plainOf(this.word.value.trim()) : "";
    const seeAll = (goods: readonly Good[]): Promise<readonly Offer[]> => Promise.all(goods.map(async (good) => ({ good, seen: await see(sampleOf(good)) })));
    const searching = this.tab === SEARCH;
    const first = this.page * across * down;
    const found = searching ? (word ? (await seeAll(all)).filter(({ seen }) => plainOf(seen.item.name).includes(word)) : []) : [];
    const count = searching ? found.length : all.length;
    const priced = searching ? new Map((await this.live.of(found.slice(first, first + across * down).map(({ good }) => good))).map((good) => [good[0], good])) : undefined;
    const here = priced ? found.slice(first, first + across * down).flatMap((one) => { const good = priced.get(one.good[0]); return good ? [{ ...one, good }] : []; }) : await seeAll(all.slice(first, first + across * down));
    if (turn !== this.turn || !this.box) return;
    this.goods.replaceChildren(...(here.length > 0 ? here.map((one, index) => at(this.plate(one), (index % across) * STEP_X, Math.floor(index / across) * STEP_Y, 120, 41))
      : [make("p", "soft", searching && !word ? "Gõ tên vật phẩm ở ô bên dưới để tìm." : "Tạm thời không có")]));
    this.turner.show(this.page, Math.max(1, Math.ceil(count / (across * down))));
    [this.chosen, this.chosenGift] = [undefined, undefined];
  }
  private async drawGifts(): Promise<void> {
    const turn = ++this.turn;
    const { across, down } = this.shape;
    const { goods } = this.donates.state;
    const here = await Promise.all(goods.slice(this.page * across * down, (this.page + 1) * across * down).map(async (good) => ({ good, seen: await see(giftOf(good)) })));
    if (turn !== this.turn || !this.box) return;
    this.goods.replaceChildren(...(here.length > 0 ? here.map((one, index) => at(this.gift(one), (index % across) * STEP_X, Math.floor(index / across) * STEP_Y, 120, 41)) : [make("p", "soft", "Tạm thời không có")]));
    this.turner.show(this.page, Math.max(1, Math.ceil(goods.length / (across * down))));
    [this.chosen, this.chosenGift] = [undefined, undefined];
  }
  private gift(one: Gift): HTMLElement {
    const { good: { id, price, limit, bought }, seen } = one;
    const words = `${number.format(price)} donate${limit > 0 ? ` (${bought}/${limit})` : ""}`;
    const plate = this.plateOf(seen, [make("span", "price", words)], () => {
      const isSecond = this.isSecond(-id);
      [this.chosen, this.chosenGift] = [undefined, one];
      this.mark(plate);
      if (isSecond) this.askGift(one);
    });
    return plate;
  }
  private askGift({ good, seen }: Gift): void {
    if (leftOf(good) < 1) return this.tell("Món này đã mua đủ số lần.");
    askNumber(this.box!, seen.item, { buy: (count) => void attempt(this.session, this.tell, this.buyGift(good, count), "Chưa mua được.") });
  }
  private async buyGift(good: DonateGood, count: number): Promise<void> {
    if (count > leftOf(good)) throw new Error(`Mỗi lần chỉ mua được tối đa ${leftOf(good)} món này.`);
    if (good.price * count > this.donates.state.donate) throw new Error(`Không đủ donate, cần ${number.format(good.price * count)}.`);
    const words = await this.donates.buy(good, count);
    if (words) this.tell(words);
  }
  private plate(one: Offer): HTMLElement {
    const { good, seen } = one;
    const plate = this.plateOf(seen, good[3].map(([kind, each]) => this.price(kind, each, good[4] === 1)), () => this.press(one, plate));
    plate.dataset.good = String(good[0]);
    return plate;
  }
  private plateOf({ item }: Seen, prices: readonly HTMLElement[], pressed: () => void): HTMLButtonElement {
    const picture = at(make("span", "slot"), 4, 4);
    picture.dataset.quality = item.rim ?? item.quality;
    if (item.picture) picture.append(Object.assign(make("img"), { src: item.picture, alt: "" }));
    const name = line(item.name, [36, 2, 83, 18]);
    name.dataset.quality = item.quality;
    const plate = make("button", "plate good", picture, name, at(make("span", "prices", ...prices), 37, 21, 82, 16));
    plate.type = "button";
    plate.ariaPressed = "false";
    if (item.tip) hint(plate, item.tip);
    plate.addEventListener("click", pressed);
    return plate;
  }
  private mark(plate: HTMLElement): void { for (const other of this.goods.querySelectorAll<HTMLElement>(".good")) other.ariaPressed = String(other === plate); }
  private price(kind: number, each: number, onlyFree: boolean): HTMLElement {
    const [key, name] = purseOf(kind, onlyFree, this.session.pay, this.currencies);
    const words = number.format(each);
    return make("span", "price", ...(key in PURSES ? [Object.assign(make("i", `coin ${key}`), { title: name }), words] : [`${words} ${name}`]));
  }
  /** One press chooses, two quick ones ask how many to buy, as in the original. What a thing is stands under the mouse, or after a long press. */
  private press(one: Offer, plate: HTMLElement): void {
    const isSecond = this.isSecond(one.good[0]);
    [this.chosen, this.chosenGift] = [one, undefined];
    this.mark(plate);
    if (isSecond) this.askHowMany(one);
  }
  private isSecond(good: number): boolean {
    const now = performance.now();
    const isSecond = this.pressed.good === good && now - this.pressed.at < TWICE;
    this.pressed = { good, at: isSecond ? 0 : now };
    return isSecond;
  }
  private askHowMany({ good, seen }: Offer): void {
    const paysWithGold = good[3].some(([kind]) => kind === GOLD);
    askNumber(this.box!, seen.item, {
      buy: (count) => void attempt(this.session, this.tell, this.buy(good, count), "Chưa mua được."),
      ...(this.big && paysWithGold ? { toCart: (count: number) => this.cart.add(good, seen, count) } : {}),
    });
  }
  private async buy(good: Good, count: number): Promise<void> {
    const { session } = this;
    const short = costOf(good, count, session.self, session.pay, this.currencies).find(({ enough }) => !enough);
    if (short) throw new Error(`Không đủ ${short.name}, cần ${number.format(short.amount)}.`);
    await session.buy(good[0], count, this.big, this.live.shown(good[0]) && good[3]);
  }

  /** The money of this page. Bound or free money is a choice where both are taken. */
  private purses(): readonly HTMLElement[] {
    const goods = this.pages.get(this.tab) ?? [];
    const kinds = [...new Set(goods.flatMap(([, , , prices]) => prices.map(([kind]) => kind)))];
    if (this.big && this.shape === BIG) return [this.payRow("goldBind", "K.ph", 0), this.payRow("gold", "Vàng", 25), ...(this.donates.state.enabled ? [at(make("p", "", at(make("b", "field", number.format(this.donates.state.donate)), 22, 1, 45, 18), line("Donate", [70, 0, 55, 19])), 0, 50, 125, 20)] : [])];
    const rows: HTMLElement[] = [];
    if (this.big || kinds.includes(GOLD)) rows.push(this.purse("goldBind", true), this.purse("gold", true));
    if (kinds.includes(SILVER)) rows.push(this.purse("moneyBind", true), this.purse("money", true));
    const own = kinds.filter((kind) => kind > 0).map((kind) => purseOf(kind, true, this.session.pay, this.currencies));
    if (this.big && this.donates.state.enabled) rows.push(make("p", "purse", make("b", "field", number.format(this.donates.state.donate)), make("span", "", "Donate")));
    if (own.length > 0) return [...rows, ...own.map(([key, name]) => this.purse(key, false, name))];
    return rows;
  }
  /** The three rows of money of the big shop. The words choose the money too. */
  private payRow(key: Purse, words: string, top: number): HTMLElement {
    const { session } = this;
    const name = PURSES[key]!;
    const pay = tick(words, session.pay.gold === key, () => void attempt(session, this.tell, session.payWith(key).then(this.drawMoney), "Chưa đổi được cách trả."));
    pay.title = `Trả bằng ${name}`;
    return at(make("p", "", at(Object.assign(make("i", `coin ${key}`), { title: name }), 0, 3), at(make("b", "field", number.format(Number(session.self[key] ?? 0))), 22, 1, 45, 18), at(pay, 76, 2)), 0, top, 125, 20);
  }
  private purse(key: string, choice: boolean, name = PURSES[key]!): HTMLElement {
    const { session } = this;
    const words = key in PURSES ? [Object.assign(make("i", `coin ${key}`), { title: name })] : [];
    const field = make("b", "field", number.format(Number(session.self[key] ?? 0)));
    if (!choice) return make("p", "purse", ...words, field, make("span", "", name));
    const one = tick(name, session.pay.silver === key || session.pay.gold === key, () => void attempt(session, this.tell, session.payWith(key as Purse).then(this.drawMoney), "Chưa đổi được cách trả."));
    one.title = `Trả bằng ${name}`;
    return make("p", "purse", ...words, field, one);
  }
}
