/** "Kỳ Linh Trang Bị" in the places of the original (QiLingPanel): rolling three lines, rolling some of them again, and the bag that folds out at the right. */
import "./kyLinhPanel.css";
import * as game from "../game/kyLinh.ts";
import type { KyLinhData } from "../game/kyLinh.ts";
import { spiritName, spiritRange, spiritWords, type SpiritLine } from "../game/gearExtras.ts";
import type { Owned } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { bagOf, inBag, isAtHand } from "../game/workshop.ts";
import { askBox, attempt } from "./ask.ts";
import { kyLinhData, number } from "./data.ts";
import { make } from "./dom.ts";
import { box as tickBox, line, press, tabsAt } from "./exact.ts";
import { panel, slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";
import { QuickShop } from "./quickShop.ts";
import { bagHandle, foldBag, WORK_BAG, type FoldBag, type Later } from "./workshopBag.ts";

const [NARROW, WIDE, TALL] = [600, 850, 360];
const NAME = "Kỳ Linh Trang Bị";
const UNFIT = "Trang bị không phù hợp";
const BUY = "Kỳ Linh Thạch không đủ tự động mua (6 vàng 1 cái)";
const YELLOW = "#ffd700";
const PLACE = 34;

export class KyLinhPanel {
  private box: HTMLElement | undefined;
  private data: KyLinhData | undefined;
  private page: 0 | 1 = 0;
  /** The piece on each page. */
  private readonly pieces: [number, number] = [0, 0];
  private seen: Seen | undefined;
  private fresh: readonly SpiritLine[] = [];
  private locks: readonly boolean[] = [false, false, false];
  private readonly buys: [boolean, boolean] = [false, false];
  private isBusy = false;
  private turn = 0;
  private bag: FoldBag | undefined;
  private readonly body = make("div");
  private readonly renew = (): void => {
    const mine = ++this.turn;
    const thing = this.session.things.get(this.pieces[this.page]);
    if (!thing || !isAtHand(thing)) this.pieces[this.page] = 0;
    void Promise.resolve(this.pieces[this.page] ? see(thing!) : undefined).then((seen) => { if (mine === this.turn) { this.seen = seen; this.draw(); this.drawBag(); } });
  };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) { this.shop = new QuickShop(session, tell); this.shop.show(({ thing }) => !thing.equipment && thing.template === game.STONE); }
  private readonly shop: QuickShop;
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    this.data = await kyLinhData();
    if (this.box) return;
    this.page = 0;
    const tabs = tabsAt(tabRow(NAME, [{ name: "Kỳ Linh" }, { name: "Trùng Chú" }], (index) => { this.page = index === 0 ? 0 : 1; this.fresh = []; this.renew(); }), 23, 34, [66, 66]);
    this.box = originalWindow(NAME, { width: NARROW, height: TALL }, () => this.close(), tabs, press("Hướng dẫn", [490, 34, 86, 20], "plain", () => this.showRules()), this.body);
    this.bag = foldBag(NARROW + 3, WORK_BAG, this.shop, () => this.drawBag());
    const handle = bagHandle(this.box, this.bag.view, [583, 117], [NARROW, WIDE], () => this.drawBag());
    this.box.append(handle);
    this.session.thingsChanged.add(this.renew);
    this.renew();
    showWindow(this.ui, this.box);
    handle.click();
  }
  private close(): void {
    this.session.thingsChanged.delete(this.renew);
    dropWindow(this.box);
    this.box = undefined;
  }
  private drawBag(): void {
    if (!this.bag?.view.isConnected) return;
    const cell = (thing: Owned): Later => async () => {
      const seen = await see(thing);
      return { item: seen.item, worn: thing.equipment && !inBag(thing), press: () => this.put(seen), about: () => explain(seen) };
    };
    const { things } = this.session;
    const gear = [...things.values()].filter((thing) => thing.equipment && isAtHand(thing)).toSorted((one, two) => one.place - two.place);
    this.bag.draw("Trang bị", gear.map(cell), bagOf(things, ({ template }) => template === game.STONE).map(cell));
  }
  private put({ thing, row }: Seen): void {
    if (!thing.equipment || this.isBusy) return;
    if (game.planOf(row) === undefined) return this.tell(UNFIT);
    this.pieces[this.page] = thing.id;
    this.fresh = [];
    this.renew();
  }
  private get stones(): number { return bagOf(this.session.things, ({ template }) => template === game.STONE).reduce((sum, { count }) => sum + count, 0); }

  private draw(): void {
    if (!this.box || !this.data) return;
    this.body.replaceChildren(at(make("div", "well thin"), 11, 55, 570, 292), at(make("div", "well thin"), 30, 83, 260, 100), at(make("div", "well thin"), 30, 213, 260, this.page === 0 ? 124 : 100), at(make("div", "well thin"), 305, 70, 260, 265),
      ...(this.page === 0 ? this.forgePage(this.data) : this.recastPage(this.data)));
  }
  private title(words: string, spot: readonly [number, number, number, number]): HTMLElement { return line(words, spot, { color: YELLOW, align: "center", tag: "h3" }); }
  private lines(all: readonly SpiritLine[], tops: readonly number[], width: number, empty: string): readonly HTMLElement[] {
    return tops.map((top, index) => {
      const one = all[index];
      if (!one) return line(empty, [40, top, width, 20]);
      const { words, value, after = "", color } = spiritWords(one);
      const element = line(`${words}${value}${after} (${spiritRange(one)})`, [40, top, width, 20]);
      element.dataset.quality = color;
      return element;
    });
  }
  private place(left: number, top: number): HTMLElement {
    const { seen } = this;
    if (!seen) return at(hint(slot(undefined), "Bấm trang bị trên cấp 150 ở bên phải để đặt vào đây."), left, top, PLACE, PLACE);
    return at(hint(slot(seen.item, () => { this.pieces[this.page] = 0; this.fresh = []; this.renew(); }), () => explain(seen)), left, top, PLACE, PLACE);
  }
  private buyBox(top: number): HTMLElement {
    return tickBox(BUY, [313, top, 248, 22], this.buys[this.page], () => { this.buys[this.page] = !this.buys[this.page]; this.draw(); }, 10);
  }
  private action(words: string, spot: readonly [number, number, number, number], done: () => void): HTMLElement {
    const button = press(words, spot, "main", done);
    button.disabled = this.isBusy;
    return button;
  }
  private forgePage({ plans }: KyLinhData): readonly HTMLElement[] {
    const plan = this.seen && game.planOf(this.seen.row);
    return [this.title("Thuộc tính KLinh", [60, 93, 200, 20]), ...this.lines(game.linesOf(this.seen?.thing), [117, 134, 150], 246, this.seen ? "Không" : ""),
      this.title("Thuộc tính có thể KLinh", [60, 219, 200, 20]), ...(plan === undefined ? [] : plans[plan]!).map((prop, index) => line(spiritName(prop), [38 + (index % 3) * 83, 239 + Math.floor(index / 3) * 24, 82, 20], { size: 11 })),
      this.title("Trang bị Kỳ Linh", [355, 104, 160, 20]), this.place(418, 133), line(`Kỳ Linh Thạch: ${number.format(this.stones)}`, [345, 183, 180, 20], { align: "center" }), line(`Kỳ Linh Thạch cần: ${game.FORGE_COST}`, [345, 209, 180, 20], { align: "center" }),
      this.action("Kỳ Linh", [405, 252, 60, 23], () => this.forge()), this.buyBox(283)];
  }
  private recastPage({ gains }: KyLinhData): readonly HTMLElement[] {
    const now = game.linesOf(this.seen?.thing);
    return [this.title("Thuộc tính Trùng Chú", [60, 93, 200, 20]), ...this.lines(this.fresh, [117, 134, 150], 246, ""), this.title("Hiện tại", [110, 219, 100, 20]), ...this.lines(now, [245, 265, 285], 214, this.seen ? "Không" : ""),
      ...[244, 264, 284].map((top, index) => {
        const lock = tickBox("", [260, top, 22, 20], this.locks[index]!, () => { this.locks = this.locks.with(index, !this.locks[index]); this.draw(); });
        lock.ariaLabel = `Khóa dòng ${index + 1}`;
        return hint(lock, "Khóa dòng này: Trùng Chú không thay đổi nó, cần thêm 5 Kỳ Linh Thạch.");
      }),
      this.title("Hiệu ứng khi trang bị đạt MAX", [320, 82, 230, 20]), ...gains.map((words, index) => line(words, [index < 3 ? 316 : 438, 104 + (index % 3) * 20, 122, 20], { size: 11 })),
      this.title("Trang bị Trùng Chú", [355, 167, 160, 20]), this.place(418, 189), line(`Kỳ Linh Thạch: ${number.format(this.stones)}`, [345, 228, 180, 20], { align: "center" }), line(`Kỳ Linh Thạch cần: ${game.recastCost(this.locks)}`, [345, 250, 180, 20], { align: "center" }),
      this.action("Trùng Chú", [398, 273, 74, 23], () => this.recast()), this.buyBox(302)];
  }
  /** Losing a full line has to be meant. */
  private work(locks: game.Locks, question: string, yes: string, run: (id: number) => Promise<boolean>): void {
    const { seen } = this;
    if (!seen) return this.tell("Hãy đặt trang bị vào ô.");
    const go = (): void => {
      if (this.isBusy) return;
      this.isBusy = true;
      this.draw();
      void attempt(this.session, this.tell, run(seen.thing.id).then((isDone) => {
        const lines = game.linesOf(this.session.things.get(seen.thing.id));
        if (!isDone) return;
        if (this.page === 1) this.fresh = lines;
        if (game.wouldLose(lines, locks)) this.tell("Chúc mừng bạn đã tạo ra 1 dòng thuộc tính đầy.");
      }), "Chưa làm được.").finally(() => { this.isBusy = false; this.renew(); });
    };
    if (game.wouldLose(game.linesOf(seen.thing), locks)) askBox(this.ui, NAME, question, yes, go);
    else go();
  }
  private forge(): void { this.work([], "Trang bị đã đầy dòng thuộc tính, xác định Kỳ Linh lại từ đầu?", "Kỳ Linh", (id) => game.forge(this.session, id, this.buys[0])); }
  private recast(): void {
    if (this.seen && game.linesOf(this.seen.thing).length === 0) return this.tell("Trang bị này chưa Kỳ Linh.");
    if (this.locks.every(Boolean)) return this.tell("Cần để lại ít nhất một dòng không khóa.");
    const { locks } = this;
    this.work(locks, "Dòng thuộc tính đầy chưa khóa, xác nhận Trùng Chú?", "Trùng Chú", (id) => game.recast(this.session, id, locks, this.buys[1]));
  }
  private showRules(): void {
    const box = panel("Hướng dẫn", () => box.remove(), make("p", "crystal-rules", this.data!.rules));
    this.ui.append(box);
  }
}
