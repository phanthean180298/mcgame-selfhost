/** The shops in the places of the original: the big one with its tabs, and the one of a person, which stands beside the bag because things are sold from there. */
import "./shopPanel.css";
import type { Owned } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { affordable, costOf, GOLD, MOST, POINT, PURSES, purseOf, SILVER, type Good, type Purse, type Shops } from "../game/shop.ts";
import { attempt, countInput } from "./ask.ts";
import { CartPanel } from "./cartPanel.ts";
import { number, shops } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { fill, line, press as pressAt } from "./exact.ts";
import { button } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, pager, showWindow, tick, tipOf } from "./original.ts";

/** The bag, as far as the shop of a person needs it. */
export interface Seller { sell(on: boolean): void; readonly isOpen: boolean; show(): void }
interface Offer { readonly good: Good; readonly seen: Seen }
const TOP = ["Pet", "Skill", "Quý", "Thời trang", "Vật phẩm bay", "Ng.liệu", "B.thạch", "Sách", "Điểm"];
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
/** Where both windows fit side by side, the bag opens together with the shop, as in the original. */
const ROOM_FOR_TWO = "(min-width: 780px) and (min-height: 526px)";
/** A thing on sale looks like an owned one that lies nowhere. */
const sampleOf = ([, equipment, template, , , color, bonuses]: Good): Owned => ({ id: 0, equipment: equipment === 1, template, place: 0, count: 1, color, stars: 0, prefix: 0, bound: false, bonuses });
const uniqueOf = (goods: readonly Good[]): readonly Good[] => [...new Map(goods.map((good) => [good[0], good])).values()];
const plainOf = (words: string): string => words.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

export class ShopPanel {
  private box: HTMLElement | undefined;
  private shop = 0;
  private pages: ReadonlyMap<string, readonly Good[]> = new Map();
  private currencies: Shops["currencies"] = {};
  private tab = "";
  private page = 0;
  private chosen = 0;
  private wanted = 1;
  private turn = 0;
  private readonly goods = make("div", "goods");
  private readonly money = make("div", "shop-money");
  private readonly turner = pager((step) => { this.page += step; this.chosen = 0; this.draw(); });
  private readonly word = Object.assign(make("input"), { type: "search", ariaLabel: "Tên vật phẩm", placeholder: "Tên vật phẩm", autocomplete: "off" } as const);
  private shape = BIG;
  private noteTurns = 0;
  private readonly cart: CartPanel;
  private form: HTMLFormElement | undefined;
  private readonly draw = (): void => { void this.drawPage().catch((error: unknown) => this.tell(wordsOf(error))); };
  private redrawCosts = (): void => undefined;
  private readonly drawMoney = (): void => { this.money.replaceChildren(...this.purses()); this.redrawCosts(); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly bag: Seller) {
    this.word.addEventListener("input", () => this.show(SEARCH));
    this.cart = new CartPanel(session, ui, tell);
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
    dropWindow(this.box);
    this.box = undefined;
  }

  private start(shop: number): void {
    this.close();
    const turn = this.turn;
    shops().then((all) => {
      if (turn !== this.turn) return;
      [this.shop, this.currencies] = [shop, all.currencies];
      this.pages = shop === 0 ? new Map([...all.big, [SEARCH, uniqueOf(all.big.flatMap(([, list]) => list))]]) : new Map([["", all.people[shop] ?? []]]);
      this.word.value = "";
      const upright = matchMedia(UPRIGHT).matches;
      this.shape = shop === 0 ? (upright ? BIG_UPRIGHT : BIG) : upright ? SMALL_UPRIGHT : SMALL;
      this.box = shop === 0 ? this.bigWindow() : this.smallWindow();
      this.box.classList.add("shop");
      showWindow(this.ui, this.box);
      if (shop > 0) { this.bag.sell(true); if (matchMedia(ROOM_FOR_TWO).matches) this.bag.show(); }
      this.session.selfChanged.add(this.drawMoney);
      this.show(shop === 0 ? "Hot" : "");
    }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private bigWindow(): HTMLElement {
    const missing = (name: string) => (): void => this.tell(`${name} chưa có trong bản mới.`);
    const cart = make("div", "tabs", Object.assign(button("Xe hàng", "plain", () => this.cart.toggle()), { className: "" }));
    const find = button("Dò tìm", "main", () => { this.show(SEARCH); this.word.focus(); });
    const load = button("Nạp", "main", missing("Nạp Vcoin"));
    if (this.shape === BIG_UPRIGHT) {
      const note = make("p", "soft", NOTES[0]!);
      const heads = this.heads(TOP, "");
      heads.append(...cart.children);
      return originalWindow("Shop", BIG_UPRIGHT, () => this.close(), at(heads, 36, 38, 270), at(this.heads(SIDE, "side"), 8, 94), at(make("div", "well", at(this.goods, 12, 9), at(this.turner.view, 60, 341)), 35, 84, 272, 374),
        at(this.word, 14, 464, 82), at(find, 100, 464, 62), at(load, 14, 495, 62), at(this.buyButton("main"), 100, 495, 62), at(note, 30, 525, 262), at(this.money, 170, 465, 140));
    }
    const note = line(NOTES[1]!, [128, 370, 290, 20], { align: "center" });
    let shown = 1;
    this.noteTurns = window.setInterval(() => { shown = 1 - shown; fill(note, NOTES[shown]!, 290); }, NOTE_TIME);
    const top = this.heads(TOP, "exact");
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
  private buyChosen(): void {
    if (this.form) this.form.requestSubmit(); else this.tell("Hãy chọn món đồ muốn mua.");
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
    [this.tab, this.page, this.chosen] = [tab, 0, 0];
    for (const head of this.box?.querySelectorAll<HTMLElement>("[role=tab]") ?? []) head.ariaSelected = String(head.dataset.tab === tab);
    this.drawMoney();
    this.draw();
  }

  private async drawPage(): Promise<void> {
    const turn = ++this.turn;
    const { across, down } = this.shape;
    const all = this.pages.get(this.tab) ?? [];
    const word = this.tab === SEARCH ? plainOf(this.word.value.trim()) : "";
    const seeAll = (goods: readonly Good[]): Promise<readonly Offer[]> => Promise.all(goods.map(async (good) => ({ good, seen: await see(sampleOf(good)) })));
    const searching = this.tab === SEARCH;
    const first = this.page * across * down;
    const found = searching ? (word ? (await seeAll(all)).filter(({ seen }) => plainOf(seen.item.name).includes(word)) : []) : [];
    const count = searching ? found.length : all.length;
    const here = searching ? found.slice(first, first + across * down) : await seeAll(all.slice(first, first + across * down));
    if (turn !== this.turn || !this.box) return;
    this.goods.replaceChildren(...(here.length > 0 ? here.map((one, index) => at(this.plate(one), (index % across) * STEP_X, Math.floor(index / across) * STEP_Y, 120, 41))
      : [make("p", "soft", searching && !word ? "Gõ tên vật phẩm ở ô bên dưới để tìm." : "Tạm thời không có")]));
    this.turner.show(this.page, Math.max(1, Math.ceil(count / (across * down))));
    this.explainGood(undefined);
  }
  private plate({ good, seen }: Offer): HTMLElement {
    const { item } = seen;
    const picture = at(make("span", "slot"), 4, 4);
    picture.dataset.quality = item.quality;
    if (item.picture) picture.append(Object.assign(make("img"), { src: item.picture, alt: "" }));
    const name = line(item.name, [36, 2, 83, 18]);
    name.dataset.quality = item.quality;
    const plate = make("button", "plate good", picture, name, at(make("span", "prices", ...good[3].map(([kind, each]) => this.price(kind, each, good[4] === 1))), 37, 21, 82, 16));
    plate.type = "button";
    plate.dataset.good = String(good[0]);
    plate.ariaPressed = "false";
    if (item.tip) hint(plate, item.tip);
    plate.addEventListener("click", () => {
      [this.chosen, this.wanted] = [this.chosen === good[0] ? 0 : good[0], 1];
      for (const other of this.goods.querySelectorAll<HTMLElement>(".good")) other.ariaPressed = String(other === plate && this.chosen > 0);
      this.explainGood(this.chosen ? { good, seen } : undefined, plate);
    });
    return plate;
  }
  private price(kind: number, each: number, onlyFree: boolean): HTMLElement {
    const [key, name] = purseOf(kind, onlyFree, this.session.pay, this.currencies);
    const words = number.format(each);
    return make("span", "price", ...(key in PURSES || key === "point" ? [Object.assign(make("i", `coin ${key}`), { title: name }), words] : [`${words} ${name}`]));
  }
  private explainGood(one: Offer | undefined, plate?: HTMLElement): void {
    this.form = one && this.buyForm(one);
    if (!one) this.redrawCosts = () => undefined;
    const words = one && explain(one.seen);
    if (words && this.form) words.append(this.form);
    tipOf(this.box!, words, plate, () => plate?.click());
  }
  /** How many, what it costs with the chosen money, and the button that buys. */
  private buyForm({ good, seen }: Offer): HTMLFormElement {
    const { session } = this;
    const count = countInput(this.wanted, MOST);
    const costs = make("div", "costs");
    const buy = Object.assign(button("Mua", "pay", () => undefined), { type: "submit" } as const);
    const read = (): number => (Number.isInteger(count.valueAsNumber) && count.valueAsNumber > 0 ? Math.min(MOST, count.valueAsNumber) : 0);
    const drawCosts = (): void => {
      this.wanted = read() || 1;
      const all = costOf(good, this.wanted, session.self, session.pay, this.currencies);
      const binds = all.some(({ key }) => key === "moneyBind" || key === "goldBind");
      costs.replaceChildren(...all.map(({ name, amount, enough }) => make("p", enough ? "price" : "price short", `${number.format(amount)} ${name}${enough ? "" : " (chưa đủ)"}`)), ...(binds ? [make("p", "soft", "Mua xong sẽ khóa")] : []));
    };
    const set = (value: number): void => { count.value = String(Math.max(1, Math.min(MOST, value))); drawCosts(); };
    const step = (words: string, name: string, press: () => void): HTMLElement => { const one = button(words, "plain", press); one.ariaLabel = name; return one; };
    count.addEventListener("input", drawCosts);
    const form = make("form", "ask", make("div", "count", step("−", "Bớt một", () => set(read() - 1)), count, step("+", "Thêm một", () => set(read() + 1)),
      step("Tối đa", "Nhiều nhất có thể mua", () => set(affordable(good, session.self, session.pay, this.currencies)))), costs, make("div", "row", ...(this.big ? [button("Vào xe hàng", "plain", () => this.cart.add(good, seen, read() || 1))] : []), buy));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (buy.disabled) return;
      buy.disabled = true;
      void attempt(session, this.tell, session.buy(good[0], this.wanted, this.big), "Chưa mua được.").then(() => { buy.disabled = false; });
    });
    drawCosts();
    this.redrawCosts = drawCosts;
    return form;
  }

  /** The money of this page. Bound or free money is a choice where both are taken. */
  private purses(): readonly HTMLElement[] {
    const goods = this.pages.get(this.tab) ?? [];
    const kinds = [...new Set(goods.flatMap(([, , , prices]) => prices.map(([kind]) => kind)))];
    if (this.big && this.shape === BIG) return [this.payRow("goldBind", "K.ph", 0), this.payRow("gold", "Vcoin", 25), ...this.pointRow(50)];
    const rows: HTMLElement[] = [];
    if (this.big || kinds.includes(GOLD)) rows.push(this.purse("goldBind", true), this.purse("gold", true));
    if (kinds.includes(SILVER)) rows.push(this.purse("moneyBind", true), this.purse("money", true));
    const own = kinds.filter((kind) => kind > 0).map((kind) => purseOf(kind, true, this.session.pay, this.currencies));
    if (own.length > 0) return [...rows, ...own.map(([key, name]) => this.purse(key, false, name))];
    return this.big || kinds.includes(POINT) ? [...rows, this.purse("point", false, "Điểm")] : rows;
  }
  /** The three rows of money of the big shop. The words choose the money too. */
  private payRow(key: Purse, words: string, top: number): HTMLElement {
    const { session } = this;
    const name = PURSES[key]!;
    const pay = tick(words, session.pay.gold === key, () => void attempt(session, this.tell, session.payWith(key).then(this.drawMoney), "Chưa đổi được cách trả."));
    pay.title = `Trả bằng ${name}`;
    return at(make("p", "", at(Object.assign(make("i", `coin ${key}`), { title: name }), 0, 3), at(make("b", "field", number.format(Number(session.self[key] ?? 0))), 22, 1, 45, 18), at(pay, 76, 2)), 0, top, 125, 20);
  }
  private pointRow(top: number): readonly HTMLElement[] {
    return [at(make("p", "", at(Object.assign(make("i", "coin point"), { title: "Điểm thưởng" }), 0, 3), at(make("b", "field", number.format(Number(this.session.self.point ?? 0))), 22, 1, 45, 18), line("Đổi điểm thưởng", [65, 0, 62, 19], { color: "#fffcad" })), 0, top, 125, 20)];
  }
  private purse(key: string, choice: boolean, name = PURSES[key]!): HTMLElement {
    const { session } = this;
    const words = key in PURSES || key === "point" ? [Object.assign(make("i", `coin ${key}`), { title: name })] : [];
    const field = make("b", "field", number.format(Number(session.self[key] ?? 0)));
    if (!choice) return make("p", "purse", ...words, field, make("span", "", name));
    const one = tick(name, session.pay.silver === key || session.pay.gold === key, () => void attempt(session, this.tell, session.payWith(key as Purse).then(this.drawMoney), "Chưa đổi được cách trả."));
    one.title = `Trả bằng ${name}`;
    return make("p", "purse", ...words, field, one);
  }
}
