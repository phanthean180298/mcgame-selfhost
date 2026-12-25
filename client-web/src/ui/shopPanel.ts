/** The shops: the one of a person, where things are also sold, and the big one with its tabs. */
import "./shopPanel.css";
import { lying, Places, type Owned } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { affordable, costOf, GOLD, MOST, POINT, PURSES, purseOf, SILVER, type Good, type Purse, type Sales, type Shops } from "../game/shop.ts";
import { askIn, attempt, countInput, secondPassword } from "./ask.ts";
import { number, sales, shops } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button, panel, slot, tabs, type Tab } from "./frame.ts";
import { explain, see, type Seen } from "./itemView.ts";

const PRECIOUS = 2;
type Kind = "goods" | "sell" | "search";
interface Page { readonly name: string; readonly kind: Kind; readonly goods: readonly Good[]; readonly body: HTMLElement; readonly list: HTMLElement }
interface Offer { readonly good: Good; readonly seen: Seen }
/** A thing on sale looks like an owned one that lies nowhere. */
const sampleOf = ([, equipment, template, , , color, bonuses]: Good): Owned => ({ id: 0, equipment: equipment === 1, template, place: 0, count: 1, color, stars: 0, prefix: 0, bound: false, bonuses });
const uniqueOf = (goods: readonly Good[]): readonly Good[] => [...new Map(goods.map((good) => [good[0], good])).values()];
const plainOf = (words: string): string => words.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

export class ShopPanel {
  private box: HTMLElement | undefined;
  private big = false;
  private shop = 0;
  private pages: readonly Page[] = [];
  private currencies: Shops["currencies"] = {};
  private paid: Sales = { i: {}, e: {} };
  private readonly about = make("div", "shop-about");
  private readonly money = make("div", "shop-money");
  private page = 0;
  /** The number of a good, or of an owned thing while selling. */
  private chosen = 0;
  private wanted = 1;
  private turn = 0;
  private readonly draw = (): void => { void this.drawPage().catch((error: unknown) => this.tell(wordsOf(error))); };
  private readonly drawIfSelling = (): void => { if (this.pages[this.page]?.kind === "sell") this.draw(); };
  private redrawCosts = (): void => undefined;
  private readonly drawMoney = (): void => { this.money.replaceChildren(...this.purses()); this.redrawCosts(); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  toggleBig(): void {
    if (this.box && this.big) return this.close();
    this.start(0);
  }
  /** The shop of a person. */
  open(shop: number): void { this.start(shop); }
  close(): void {
    this.turn += 1;
    this.session.thingsChanged.delete(this.drawIfSelling);
    this.session.selfChanged.delete(this.drawMoney);
    this.box?.remove();
    this.box = undefined;
  }

  private start(shop: number): void {
    this.close();
    const turn = this.turn;
    Promise.all([shops(), sales()]).then(([all, paid]) => {
      if (turn !== this.turn) return;
      [this.big, this.shop, this.currencies, this.paid] = [shop === 0, shop, all.currencies, paid];
      this.show(all);
    }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private show(all: Shops): void {
    const goods = all.people[this.shop] ?? [];
    this.pages = this.big
      ? [...all.big.map(([name, list]) => this.newPage(name, "goods", list)), this.newPage("Dò tìm", "search", uniqueOf(all.big.flatMap(([, list]) => list)))]
      : [this.newPage("Mua", "goods", goods), this.newPage("Bán", "sell", [])];
    [this.page, this.chosen] = [0, 0];
    const heads = tabs(this.pages.map(({ name, body }, index): Tab => ({ name, body, shown: () => { [this.page, this.chosen] = [index, 0]; if (this.box) { this.drawMoney(); this.draw(); } } })));
    /** The many tabs of the big shop need the whole width. */
    const above = this.big ? [heads.firstElementChild!] : [];
    this.box = panel(this.big ? "Shop" : "Cửa hàng", () => this.close(), ...above, make("div", "shop-body", make("div", "shop-left", heads, this.money), this.about));
    this.box.classList.add("window", "shop");
    this.box.classList.toggle("big", this.big);
    this.ui.append(this.box);
    this.session.thingsChanged.add(this.drawIfSelling);
    this.session.selfChanged.add(this.drawMoney);
    this.drawMoney();
    this.draw();
    this.box.querySelector<HTMLElement>(".close")!.focus({ preventScroll: true });
  }
  private newPage(name: string, kind: Kind, goods: readonly Good[]): Page {
    const list = make("div", kind === "sell" ? "slots" : "goods");
    if (kind !== "search") return { name, kind, goods, list, body: make("div", "well shop-list", list) };
    const word = Object.assign(make("input"), { type: "search", placeholder: "Tên vật phẩm", ariaLabel: "Tên vật phẩm", autocomplete: "off" } as const);
    word.addEventListener("input", this.draw);
    return { name, kind, goods, list, body: make("div", "well shop-list", word, list) };
  }

  private async drawPage(): Promise<void> {
    const turn = ++this.turn;
    const page = this.pages[this.page]!;
    if (page.kind === "sell") return this.drawSelling(page, turn);
    const word = plainOf(page.body.querySelector("input")?.value.trim() ?? "");
    const all = page.kind === "search" && !word ? [] : await Promise.all(page.goods.map(async (good) => ({ good, seen: await see(sampleOf(good)) })));
    if (turn !== this.turn) return;
    const found = word ? all.filter(({ seen }) => plainOf(seen.item.name).includes(word)) : all;
    page.list.replaceChildren(...(found.length > 0 ? found.map((one) => this.goodLine(one)) : [make("p", "soft", page.kind === "search" && !word ? "Gõ tên vật phẩm để tìm." : "Tạm thời không có")]));
    this.explainGood(found.find(({ good }) => good[0] === this.chosen));
  }
  private goodLine({ good, seen }: Offer): HTMLElement {
    const { item } = seen;
    const picture = make("span", "slot");
    picture.dataset.quality = item.quality;
    if (item.picture) picture.append(Object.assign(make("img"), { src: item.picture, alt: "", loading: "lazy" } as const));
    const prices = good[3].map(([kind, each]) => `${number.format(each)} ${purseOf(kind, good[4] === 1, this.session.pay, this.currencies)[1]}`);
    const line = make("button", "good", picture, make("span", "good-words", make("b", "", item.name), make("span", "price", prices.join(" + "))));
    line.type = "button";
    line.dataset.good = String(good[0]);
    line.ariaPressed = String(good[0] === this.chosen);
    line.addEventListener("click", () => {
      [this.chosen, this.wanted] = [this.chosen === good[0] ? 0 : good[0], 1];
      for (const other of line.parentElement!.querySelectorAll<HTMLElement>(".good")) other.ariaPressed = String(other === line && this.chosen > 0);
      this.explainGood(this.chosen ? { good, seen } : undefined);
    });
    return line;
  }
  private explainGood(one: Offer | undefined): void {
    this.about.classList.toggle("empty", !one);
    this.about.replaceChildren(one ? explain(one.seen) : make("p", "soft", "Chọn một món đồ để xem."));
    if (one) this.about.firstElementChild!.append(this.buyForm(one.good));
  }
  /** How many, what it costs with the chosen money, and the button that buys. */
  private buyForm(good: Good): HTMLElement {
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
      step("Tối đa", "Nhiều nhất có thể mua", () => set(affordable(good, session.self, session.pay, this.currencies)))), costs, make("div", "row", buy));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      buy.disabled = true;
      void attempt(session, this.tell, session.buy(good[0], this.wanted, this.big), "Chưa mua được.").then(() => { buy.disabled = false; });
    });
    drawCosts();
    this.redrawCosts = drawCosts;
    return form;
  }

  private async drawSelling({ list }: Page, turn: number): Promise<void> {
    const things = [...lying(this.session.things, Places.bag)].sort(([one], [two]) => one - two).map(([, thing]) => thing);
    const seen = await Promise.all(things.map(see));
    if (turn !== this.turn) return;
    const focused = this.box?.contains(document.activeElement) || document.activeElement === document.body;
    list.replaceChildren(...seen.map((one) => {
      const place = slot(one.item, () => { this.chosen = this.chosen === one.thing.id ? 0 : one.thing.id; this.draw(); });
      place.ariaPressed = String(one.thing.id === this.chosen);
      place.classList.toggle("unwanted", this.paidFor(one.thing) === 0);
      return place;
    }));
    /** A sold thing takes the focus with it, and Escape would no longer be heard. */
    if (focused) (list.querySelector<HTMLElement>('[aria-pressed="true"]') ?? this.box?.querySelector<HTMLElement>(".close"))?.focus({ preventScroll: true });
    const one = seen.find(({ thing }) => thing.id === this.chosen);
    this.about.classList.toggle("empty", !one);
    this.about.replaceChildren(one ? this.explainSale(one) : make("p", "soft", things.length > 0 ? "Chọn một món đồ để bán." : "Túi đồ đang trống."));
  }
  private paidFor({ equipment, template, count }: Owned): number { return ((equipment ? this.paid.e : this.paid.i)[template] ?? 0) * count; }
  private explainSale(one: Seen): HTMLElement {
    const { thing, row } = one;
    const paid = this.paidFor(thing);
    if (paid === 0) { const words = explain(one); words.append(make("p", "price short", "Cửa hàng không mua món này.")); return words; }
    const sell = (second?: string): void => { void attempt(this.session, this.tell, this.session.sell(thing.id, second), "Chưa bán được."); };
    const words = explain(one, button("Bán", "main", () => {
      if (row[4] <= PRECIOUS) return askIn(this.about, "Đồng ý", [make("p", "", "Xác nhận bán vật phẩm này?")], this.draw, () => { this.draw(); sell(); });
      const word = secondPassword();
      askIn(this.about, "Bán", [make("p", "", "Món quý cần mật khẩu cấp 2 để bán."), word], this.draw, () => sell(word.value));
    }));
    words.querySelector(".row")!.before(make("p", "price", `Bán được ${number.format(paid)} ${thing.bound ? "N.phiếu" : "Bạc"}`));
    return words;
  }

  /** The money this page takes. Bound or free money is a choice where both are taken. */
  private purses(): readonly HTMLElement[] {
    const { session } = this;
    const { kind, goods } = this.pages[this.page]!;
    const field = (name: string, key: string): readonly HTMLElement[] => [make("span", "", name), make("b", "field", number.format(Number(session.self[key] ?? 0)))];
    if (kind === "sell") return (["moneyBind", "money"] as const).map((key) => make("p", "", ...field(PURSES[key]!, key)));
    const pair = (keys: readonly Purse[]): readonly HTMLElement[] => keys.map((key) => {
      const purse = make("button", "purse", ...field(PURSES[key]!, key));
      purse.type = "button";
      purse.ariaPressed = String(session.pay.silver === key || session.pay.gold === key);
      purse.title = `Trả bằng ${PURSES[key]!}`;
      purse.addEventListener("click", () => { void attempt(session, this.tell, session.payWith(key).then(() => { this.drawMoney(); this.draw(); }), "Chưa đổi được cách trả."); });
      return purse;
    });
    const kinds = [...new Set(goods.flatMap(([, , , prices]) => prices.map(([one]) => one)))].sort((one, two) => two - one);
    return kinds.flatMap((one) => {
      const either = goods.some(([, , , prices, unbound]) => unbound === 0 && prices.some(([other]) => other === one));
      if (either && one === SILVER) return pair(["moneyBind", "money"]);
      if (either && one === GOLD) return pair(["goldBind", "gold"]);
      const [key, name] = purseOf(one, true, session.pay, this.currencies);
      return [make("p", one === POINT || one > 0 ? "points" : "", ...field(name, key))];
    });
  }
}
