/** "Shop Sách Đa Dụng": food that raises stats (shop 138) and the books that bring monsters (shop 137), for 1, 3, 6 and 12 hours, sold for silver. A window of our own in the look of the shops of the original. */
import "./huntBooksPanel.css";
import { HEAD, HOURS, LENGTHS, placeOf, STEP_X } from "../game/huntBooks.ts";
import { LivePrices } from "../game/livePrices.ts";
import { coinsFor } from "../game/moneyLock.ts";
import type { Session } from "../game/session.ts";
import { costOf, isSold, PURSES, purseOf, type Good, type Shops } from "../game/shop.ts";
import { askBox, attempt } from "./ask.ts";
import { shops } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { line, press, tabsAt } from "./exact.ts";
import { see, type Seen } from "./itemView.ts";
import { askNumber, closeNumber } from "./numberBox.ts";
import { at, dropWindow, originalWindow, showWindow, tick } from "./original.ts";
import { plateOf, sampleOf, twice } from "./shopPlate.ts";
import { tabRow } from "./tables.ts";

const NAME = "Shop Sách Đa Dụng";
interface Page { readonly name: string; readonly shop: string; readonly kinds: readonly string[]; readonly note: string }
const FOOD: Page = {
  name: "Món tăng chỉ số", shop: "138",
  kinds: ["Hải Tiên Toàn Gia Phúc: tăng 15% liên kích", "Canh Ngũ Đậu: tăng 15% phản kích", "Gân Bò Xào: tăng 25% bạo kích", "Xúp Gan Dê: tăng 15% chính xác", "Canh Khoái Khẩu: tốc độ gấp đôi", "Nem Nướng: tăng 100 tấn công", "Hamburger Lớn: tăng 400 giới hạn HP", "Mì Bò Lớn: tăng 400 giới hạn MP"],
  note: "Dùng thêm món cùng loại thì thời gian được cộng dồn. Mua bằng ngân phiếu thì món ăn bị khóa.",
};
const BOOKS: Page = {
  name: "Sách gặp quái", shop: "137",
  kinds: ["Gặp Địch Tại Chỗ: đứng yên vẫn gặp quái", "Gặp Đầy Quái: trận nào cũng đủ quái", "Gặp Địch Điên Cuồng: cứ đi là gặp quái"],
  note: "Dùng thêm sách cùng loại thì thời gian được cộng dồn. Mua bằng ngân phiếu thì sách bị khóa.",
};
const PAGES = [FOOD, BOOKS] as const;
/** So many kinds are seen at once, with the heading of the next below them to show that the others roll into view. */
const SEEN_KINDS = 4;
/** Millions are hard to read without points between the thousands. */
const sum = new Intl.NumberFormat("vi-VN");
const CHANGED = "giá vừa thay đổi";
const UPRIGHT = "(max-width: 560px)";
const [PLATE_WIDTH, PLATE_HEIGHT] = [120, 41];
interface Offer { readonly good: Good; readonly seen: Seen }

export class HuntBooksPanel {
  private box: HTMLElement | undefined;
  private currencies: Shops["currencies"] = {};
  private packed: readonly Good[] = [];
  private chosen: Offer | undefined;
  private turn = 0;
  private across: number = HOURS;
  private page: Page = FOOD;
  private people: Shops["people"] = {};
  private readonly goods = make("div", "hunt-goods");
  private readonly note = make("p", "soft hunt-note");
  private readonly money = make("div", "hunt-money");
  private readonly isSecond = twice();
  private readonly live: LivePrices;
  private readonly drawMoney = (): void => { this.money.replaceChildren(this.purse("moneyBind"), this.purse("money")); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.live = new LivePrices(session);
    session.listen("onRedMsg", (words) => { if (this.box && String(words).includes(CHANGED)) { this.live.forget(); this.redraw(); } });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private close(): void {
    this.turn += 1;
    this.session.selfChanged.delete(this.drawMoney);
    closeNumber();
    dropWindow(this.box);
    this.box = undefined;
  }
  private async open(): Promise<void> {
    const all = await shops();
    if (this.box) return;
    [this.people, this.currencies] = [all.people, all.currencies];
    this.across = matchMedia(UPRIGHT).matches ? HOURS / 2 : HOURS;
    const wide = this.across * STEP_X + 14;
    const tall = placeOf(SEEN_KINDS * HOURS, this.across).top + 12;
    const tabs = tabRow(NAME, PAGES.map(({ name }) => ({ name })), (index) => { this.show(PAGES[index]!); this.redraw(); });
    this.box = originalWindow(NAME, { width: wide + 30, height: tall + 160 }, () => this.close(), tabsAt(tabs, 15, 36, [110, 100]), at(make("div", "well", at(this.goods, 10, 6, wide - 12, tall - 12)), 15, 62, wide, tall),
      at(this.note, 18, tall + 67, wide - 6), at(this.money, 18, tall + 104), press("Mua", [wide - 47, tall + 108, 60, 23], "main", () => this.buyChosen()));
    this.box.classList.add("hunt-books");
    this.session.selfChanged.add(this.drawMoney);
    this.drawMoney();
    this.show(FOOD);
    showWindow(this.ui, this.box);
    await this.draw();
  }
  private show(page: Page): void {
    this.page = page;
    this.chosen = undefined;
    this.packed = (this.people[page.shop] ?? []).filter(isSold);
    this.note.textContent = page.note;
    this.goods.replaceChildren();
    this.goods.scrollTop = 0;
  }
  private redraw(): void { void this.draw().catch((error: unknown) => this.tell(wordsOf(error))); }
  private async draw(): Promise<void> {
    const turn = ++this.turn;
    const onSale = new Map((await this.live.of(this.packed)).map((good) => [good[0], good]));
    const offers = await Promise.all(this.packed.map(async ([id]) => { const good = onSale.get(id); return good && { good, seen: await see(sampleOf(good)) }; }));
    if (turn !== this.turn || !this.box) return;
    this.chosen = undefined;
    const width = this.across * STEP_X - 6;
    if (onSale.size === 0) return this.goods.replaceChildren(line("Tạm thời không có", [0, 60, width, 20], { align: "center" }));
    const heads = this.page.kinds.map((words, kind) => line(words, [0, placeOf(kind * HOURS, this.across).top - HEAD, width, HEAD], { color: "#1deefb" }));
    this.goods.replaceChildren(...heads, ...offers.flatMap((offer, index) => {
      if (!offer) return [];
      const { left, top } = placeOf(index, this.across);
      return [at(this.plate(offer, index), left, top, PLATE_WIDTH, PLATE_HEIGHT)];
    }));
  }
  /** The names are too long for a plate, so it tells the length, and the heading tells the kind. */
  private plate(offer: Offer, index: number): HTMLElement {
    const { good, seen } = offer;
    const short = { ...seen, item: { ...seen.item, name: `${LENGTHS[index % HOURS]} giờ` } };
    const prices = good[3].map(([kind, each]) => {
      const [key, name] = purseOf(kind, good[4] === 1, this.session.pay, this.currencies);
      return make("span", "price", Object.assign(make("i", `coin ${key}`), { title: name }), sum.format(each));
    });
    const plate = plateOf(short, prices, () => {
      const isSecond = this.isSecond(good[0]);
      this.chosen = offer;
      for (const other of this.goods.querySelectorAll<HTMLElement>(".good")) other.ariaPressed = String(other === plate);
      if (isSecond) this.buyChosen();
    });
    plate.ariaLabel = seen.item.name;
    return plate;
  }
  private buyChosen(): void {
    if (!this.box) return;
    if (!this.chosen) return this.tell("Hãy chọn món muốn mua.");
    const { good, seen } = this.chosen;
    askNumber(this.box, seen.item, { buy: (count) => {
      const costs = costOf(good, count, this.session.self, this.session.pay, this.currencies);
      const short = costs.find(({ enough }) => !enough);
      if (short) return this.tell(`Không đủ ${short.name}, cần ${sum.format(short.amount)}.`);
      askBox(this.ui, NAME, `Mua ${count} ${seen.item.name} hết ${costs.map(({ amount, name }) => `${sum.format(amount)} ${name}`).join(", ")}?`,
        () => void attempt(this.session, this.tell, this.buy(good, count), "Chưa mua được."));
    } });
  }
  private async buy(good: Good, count: number): Promise<void> {
    await this.session.unlock(coinsFor(good, this.session.pay));
    await this.session.buy(good[0], count, false, this.live.shown(good[0]) && good[3]);
  }
  /** Bound or free silver, as in the shops of the original. */
  private purse(key: "moneyBind" | "money"): HTMLElement {
    const { session } = this;
    const name = PURSES[key]!;
    const choose = tick(name, session.pay.silver === key, () => void attempt(session, this.tell, session.payWith(key).then(() => { this.drawMoney(); this.redraw(); }), "Chưa đổi được cách trả."));
    choose.title = `Trả bằng ${name}`;
    return make("p", "purse", Object.assign(make("i", `coin ${key}`), { title: name }), make("b", "field", sum.format(Number(session.self[key] ?? 0))), choose);
  }
}
