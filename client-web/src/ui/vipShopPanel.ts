/** The shop for VIP in the places of the original: six changing goods with the list of buyers beside them, and everything they are picked from on a second tab. */
import "./vipShopPanel.css";
import type { Owned } from "../game/items.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import type { Good } from "../game/shop.ts";
import { buyOffer, changeOffers, readVipShop, REFRESH_PRICE, REFRESHES, type Bought, type Offer, type VipShop } from "../game/vipShop.ts";
import { askBox, attempt } from "./ask.ts";
import { number, vipGoods } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button, slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { see } from "./itemView.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { isUpright, tabRow } from "./tables.ts";

const WIDE = { width: 590, height: 380, across: 4, down: 5 };
const TALL = { width: 350, height: 600, across: 2, down: 9 };
const [STEP_X, STEP_Y] = [138, 47];
const TIME = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" });
type Kind = Pick<Offer, "equipment" | "template">;

export class VipShopPanel {
  private box: HTMLElement | undefined;
  private shop: VipShop | undefined;
  private goods: readonly Good[] = [];
  private shape = WIDE;
  private page = 0;
  private turn = 0;
  private isBusy = false;
  private isOpening = false;
  private readonly today = make("div", "vip-today");
  private readonly list = make("div", "vip-list");
  private readonly every = make("div", "vip-every");
  private readonly turner = pager((step) => { this.page += step; this.show(this.drawEvery()); });

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    if (this.isOpening) return;
    this.isOpening = true;
    void attempt(this.session, this.tell, this.open(), "Chưa mở được Shop VIP.").then(() => { this.isOpening = false; });
  }
  private async open(): Promise<void> {
    const isVip = numberOf(this.session.self, "pmLevel") > 0;
    [this.goods, this.shop] = await Promise.all([vipGoods(), isVip ? readVipShop(this.session) : undefined]);
    this.page = 0;
    this.shape = isUpright() ? TALL : WIDE;
    this.every.replaceChildren(this.list, this.turner.view, make("p", "soft", "Là thành viên VIP sẽ mua được ngay các vật phẩm này!"), button("Trở thành VIP", "main", () => this.noVip()));
    const tabs = tabRow("Shop VIP", [{ name: "Làm mới" }, { name: "Tất cả vật phẩm" }], (index) => this.turnTo(index));
    this.box = originalWindow("Shop VIP", this.shape, () => this.close(), at(tabs, 18, 38), this.today, this.every);
    this.box.classList.add("vip-shop");
    this.turnTo(0);
    showWindow(this.ui, this.box);
    this.show(this.drawToday());
    this.show(this.drawEvery());
  }
  private close(): void { dropWindow(this.box); this.box = undefined; }
  private turnTo(index: number): void { [this.today.hidden, this.every.hidden] = [index !== 0, index === 0]; }
  private show(drawn: Promise<void>): void { drawn.catch((error: unknown) => this.tell(wordsOf(error))); }
  private noVip(): void { this.tell("VIP chưa có trong bản mới."); }

  /** How a thing on sale looks. What only equipment has stands with the goods. */
  private sample({ equipment, template }: Kind): Owned {
    const [, , , , , color = 0, bonuses = []] = this.goods.find(([, isEquipment, one]) => (isEquipment === 1) === equipment && one === template) ?? [];
    return { id: 0, equipment, template, place: 0, count: 1, color, stars: 0, prefix: 0, bound: false, bonuses };
  }
  private async drawToday(): Promise<void> {
    const { shop } = this;
    const turn = ++this.turn;
    const change = button("Lập tức làm mới", "main", () => this.askChange());
    if (!shop) {
      change.disabled = true;
      this.today.replaceChildren(make("p", "well vip-none", "Chỉ có VIP mới có thể sử dụng Shop VIP. Xem các vật phẩm của shop ở thẻ Tất cả vật phẩm."));
      return;
    }
    const [plates, lines] = await Promise.all([Promise.all(shop.offers.map((offer) => this.plate(offer))), Promise.all(shop.bought.map((one) => this.line(one)))]);
    if (turn !== this.turn) return;
    this.today.replaceChildren(make("div", "vip-offers", ...plates),
      make("section", "well vip-buyers", make("h3", "", "Bảng may mắn"), make("div", "scroll", ...(lines.length > 0 ? lines : [make("p", "soft", "Chưa có ai mua.")]))),
      make("p", "vip-time", shop.changesAt > 0 ? `Lần làm mới sau: ${TIME.format(shop.changesAt)}` : "Tạm thời chưa có"), change);
  }
  private async plate(offer: Offer): Promise<HTMLElement> {
    const { item } = await see(this.sample(offer));
    const buy = button(offer.isSold ? "Đã mua" : "Mua", "pay", () => askBox(this.ui, "Shop VIP", `Mua ${item.name} với giá ${number.format(offer.price)} Vcoin?`, "Mua", () => void this.act((shop) => buyOffer(this.session, shop, offer.id), "Chưa mua được.")));
    buy.disabled = offer.isSold;
    const was = offer.before > offer.price && !offer.isSold ? [make("s", "", number.format(offer.before))] : [];
    return make("article", "well vip-offer", slot(item), make("b", "", item.name), make("p", "price", ...was, ` ${number.format(offer.price)} Vcoin`), buy);
  }
  private async line({ who, equipment, template }: Bought): Promise<HTMLElement> {
    const { item } = await see(this.sample({ equipment, template }));
    const name = make("b", "", item.name);
    name.dataset.quality = item.quality;
    return make("p", "", `${who} mua `, item.tip ? hint(name, item.tip) : name);
  }
  private askChange(): void {
    askBox(this.ui, "Làm mới shop", `Đổi sang 6 vật phẩm khác? Lần đầu trong ngày miễn phí, sau đó ${REFRESH_PRICE} Vcoin mỗi lần, nhiều nhất ${REFRESHES} lần một ngày.`, "Làm mới", () => void this.act(() => changeOffers(this.session), "Chưa làm mới được."));
  }
  private async act(deed: (shop: VipShop) => Promise<VipShop | undefined>, failed: string): Promise<void> {
    const { shop } = this;
    if (!shop || this.isBusy) return;
    this.isBusy = true;
    await attempt(this.session, this.tell, deed(shop).then((next) => {
      if (!next) throw new Error(failed);
      this.shop = next;
      return this.drawToday();
    }), failed);
    this.isBusy = false;
  }

  private async drawEvery(): Promise<void> {
    const { across, down } = this.shape;
    const { page } = this;
    const here = this.goods.slice(page * across * down, (page + 1) * across * down);
    const plates = await Promise.all(here.map(async ([, equipment, template, prices], index) => {
      const { item } = await see(this.sample({ equipment: equipment === 1, template }));
      const words = make("span", "vip-words", make("b", "", item.name), make("span", "price", `${number.format(prices[0]?.[1] ?? 0)} Vcoin`));
      return at(make("div", "plate vip-good", slot(item), words), (index % across) * STEP_X, Math.floor(index / across) * STEP_Y, 132, 43);
    }));
    if (page !== this.page) return;
    this.list.replaceChildren(...plates);
    this.turner.show(page, Math.max(1, Math.ceil(this.goods.length / (across * down))));
  }
}
