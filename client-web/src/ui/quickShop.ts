/** "Cửa hàng" in the bag at the side: the goods of the big shop that the page beside it takes. One press chooses, two quick ones ask how many to buy. */
import "./quickShop.css";
import { LivePrices } from "../game/livePrices.ts";
import type { Session } from "../game/session.ts";
import { coinsFor } from "../game/moneyLock.ts";
import { costOf, isSold, type Good, type Shops } from "../game/shop.ts";
import { attempt } from "./ask.ts";
import { number, shops } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { see, type Seen } from "./itemView.ts";
import { askNumber } from "./numberBox.ts";
import { at, pager } from "./original.ts";
import { plateOf, priceOf, sampleOf, twice, uniqueOf } from "./shopPlate.ts";

interface Offer { readonly good: Good; readonly seen: Seen }
export type Takes = (one: Seen) => boolean;
const [WIDTH, HEIGHT, GAP_X, GAP_Y, ACROSS] = [112, 41, 3, 4, 2] as const;
const [LEFT, TOP, TURNER_LEFT] = [6, 9, 45] as const;
/** Every thing the big shop sells, seen once: the item tables do not change. */
let all: Promise<{ readonly offers: readonly Offer[]; readonly currencies: Shops["currencies"] }> | undefined;
const offers = (): NonNullable<typeof all> => all ??= shops().then(async ({ big, currencies }) => {
  const goods = uniqueOf(big.flatMap(([, list]) => list).filter(isSold));
  return { currencies, offers: await Promise.all(goods.map(async (good) => ({ good, seen: await see(sampleOf(good)) }))) };
}).catch((error: unknown) => { all = undefined; throw error; });

export class QuickShop {
  readonly view = make("div", "quick-shop");
  private takes: Takes = () => false;
  private page = 0;
  private turn = 0;
  private rows = 2;
  private readonly live: LivePrices;
  private readonly isSecond = twice();
  private readonly goods = make("div");
  private readonly turner = pager((step) => { this.page += step; this.draw(); });
  constructor(private readonly session: Session, private readonly tell: (words: string) => void) { this.live = new LivePrices(session); }

  /** How many rows there are, and where the row with the pages stands below them. */
  shape(rows: number, turnerTop: number): void {
    this.rows = rows;
    this.view.replaceChildren(at(this.goods, LEFT, TOP), at(this.turner.view, TURNER_LEFT, turnerTop));
  }
  /** What the page beside it takes. While the bag is open the goods wait. */
  show(takes: Takes): void { this.takes = takes; if (this.view.isConnected) this.draw(); }
  draw(): void { void this.fill().catch((error: unknown) => this.tell(wordsOf(error))); }

  private async fill(): Promise<void> {
    const turn = ++this.turn;
    const { offers: known, currencies } = await offers();
    const fits = known.filter(({ seen }) => this.takes(seen));
    const prices = new Map((await this.live.of(fits.map(({ good }) => good))).map((good) => [good[0], good]));
    if (turn !== this.turn) return;
    const here = fits.flatMap(({ good, seen }) => { const now = prices.get(good[0]); return now ? [{ good: now, seen }] : []; });
    const most = this.rows * ACROSS;
    const pages = Math.max(1, Math.ceil(here.length / most));
    this.page = Math.max(0, Math.min(this.page, pages - 1));
    this.turner.show(this.page, pages);
    this.goods.replaceChildren(...here.slice(this.page * most, (this.page + 1) * most).map((one, index) =>
      at(this.plate(one, currencies), (index % ACROSS) * (WIDTH + GAP_X), Math.floor(index / ACROSS) * (HEIGHT + GAP_Y), WIDTH, HEIGHT)));
  }
  private plate(one: Offer, currencies: Shops["currencies"]): HTMLElement {
    const { good, seen } = one;
    const plate = plateOf(seen, good[3].map(([kind, each]) => priceOf(this.session.pay, currencies, kind, each, good[4] === 1)), () => {
      for (const other of this.goods.children) other.ariaPressed = String(other === plate);
      const over = this.view.closest<HTMLElement>(".original");
      if (this.isSecond(good[0]) && over) askNumber(over, seen.item, { buy: (count) => void attempt(this.session, this.tell, this.buy(good, count, currencies), "Chưa mua được.") });
    }, WIDTH);
    return plate;
  }
  private async buy(good: Good, count: number, currencies: Shops["currencies"]): Promise<void> {
    const { session } = this;
    const short = costOf(good, count, session.self, session.pay, currencies).find(({ enough }) => !enough);
    if (short) throw new Error(`Không đủ ${short.name}, cần ${number.format(short.amount)}.`);
    await session.unlock(coinsFor(good, session.pay));
    try { await session.buy(good[0], count, true, this.live.shown(good[0]) && good[3]); } catch (error) {
      this.live.forget();
      this.draw();
      throw error;
    }
  }
}
