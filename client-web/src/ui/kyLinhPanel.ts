/** "Kỳ Linh Trang Bị" in the places of the original (QiLingPanel): rolling three lines, rolling some of them again, and the bag that folds out at the right. */
import "./kyLinhPanel.css";
import * as game from "../game/kyLinh.ts";
import type { KyLinhData } from "../game/kyLinh.ts";
import { spiritName, spiritRange, spiritWords, type SpiritLine } from "../game/gearExtras.ts";
import type { Owned } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { bagOf, inBag, isAtHand } from "../game/workshop.ts";
import { askBox, attempt, showRules } from "./ask.ts";
import { kyLinhData, number } from "./data.ts";
import { make } from "./dom.ts";
import { box as tickBox, line, link, press, tabsAt } from "./exact.ts";
import { slot } from "./frame.ts";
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
const YELLOW = "#f9f900";
const PLACE = 34;
const [SPIRIT_COLUMNS, SPIRIT_ROWS] = [[40, 118, 203], [239, 263, 289, 313]] as const;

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
    this.box = originalWindow(NAME, { width: NARROW, height: TALL }, () => this.close(), tabs, link("Hướng dẫn", [480, 34, 101, 22], () => showRules(this.ui, this.data!.rules), { bold: true }), this.body);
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
    this.body.replaceChildren(at(make("div", "well"), 11, 55, 570, 292), at(make("div", "well"), 30, 83, 260, 100), at(make("div", "well"), 30, 213, 260, this.page === 0 ? 124 : 100), at(make("div", "well"), 305, 70, 260, 265),
      ...(this.page === 0 ? this.forgePage(this.data) : this.recastPage(this.data)));
  }
  private title(words: string, spot: readonly [number, number, number, number], color?: string): HTMLElement { return line(words, spot, { align: "center", tag: "h3", ...(color ? { color } : {}) }); }
  private lines(all: readonly SpiritLine[], tops: readonly number[], width: number, empty: string): readonly HTMLElement[] {
    return tops.map((top, index) => {
      const one = all[index];
      if (!one) return line(empty, [49, top, width, 20]);
      const { words, value, after = "", color } = spiritWords(one);
      const amount = make("span", "", `${value}${after}`);
      amount.style.color = color === "common" ? "" : `var(--q-${color})`;
      const range = ` (${spiritRange(one)})`;
      const element = line(`${words}${value}${after}${range}`, [49, top, width, 20]);
      element.replaceChildren(words, amount, range);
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
    const button = press(words, spot, "plain", done);
    button.disabled = this.isBusy;
    return button;
  }
  private forgePage({ plans }: KyLinhData): readonly HTMLElement[] {
    const plan = this.seen && game.planOf(this.seen.row);
    return [this.title("Thuộc tính KLinh", [60, 93, 200, 20]), ...this.lines(game.linesOf(this.seen?.thing), [117, 134, 150], 236, this.seen ? "Không" : ""),
      this.title("Thuộc tính có thể KLinh", [60, 223, 200, 20]), ...(plan === undefined ? [] : plans[plan]!).map((prop, index) => line(spiritName(prop), [SPIRIT_COLUMNS[index % 3]!, SPIRIT_ROWS[Math.floor(index / 3)]!, 77, 20])),
      this.title("Trang bị Kỳ Linh", [355, 104, 191, 20], YELLOW), this.place(415, 133), line(`Kỳ Linh Thạch: ${number.format(this.stones)}`, [345, 183, 186, 20], { align: "center" }), line(`Kỳ Linh Thạch cần: ${game.FORGE_COST}`, [345, 209, 186, 20], { align: "center" }),
      this.action("Kỳ Linh", [410, 252, 50, 23], () => this.forge()), this.buyBox(283)];
  }
  private recastPage({ gains }: KyLinhData): readonly HTMLElement[] {
    const now = game.linesOf(this.seen?.thing);
    return [this.title("Thuộc tính Trùng Chú", [60, 93, 200, 20]), ...this.lines(this.fresh, [117, 134, 150], 236, ""), this.title("Hiện tại", [110, 223, 97, 20]), ...this.lines(now, [247, 264, 280], 206, this.seen ? "Không" : ""),
      ...[242, 262, 282].map((top, index) => {
        const lock = tickBox("", [258, top, 22, 22], this.locks[index]!, () => { this.locks = this.locks.with(index, !this.locks[index]); this.draw(); });
        lock.ariaLabel = `Khóa dòng ${index + 1}`;
        return hint(lock, "Khóa dòng này: Trùng Chú không thay đổi nó, cần thêm 5 Kỳ Linh Thạch.");
      }),
      line("Hiệu ứng khi trang bị đạt MAX", [329, 84, 236, 20], { color: YELLOW, tag: "h3" }), ...gains.map((words, index) => line(words, [index < 3 ? 329 : 444, 106 + (index % 3) * 22, 113, 20])),
      this.title("Trang bị Trùng Chú", [355, 167, 190, 20], YELLOW), this.place(416, 189), line(`Kỳ Linh Thạch: ${number.format(this.stones)}`, [345, 231, 186, 20], { align: "center" }), line(`Kỳ Linh Thạch cần: ${game.recastCost(this.locks)}`, [345, 253, 186, 20], { align: "center" }),
      this.action("Trùng Chú", [402, 275, 67, 23], () => this.recast()), this.buyBox(300)];
  }
  /** Losing a full line has to be meant. */
  private work(locks: game.Locks, question: string, run: (id: number) => Promise<boolean>): void {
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
        if (game.wouldLose(lines, locks)) this.tell("Chúc mừng bạn đã tạo ra 1 dòng thuộc tính mới.");
      }), "Chưa làm được.").finally(() => { this.isBusy = false; this.renew(); });
    };
    if (game.wouldLose(game.linesOf(seen.thing), locks)) askBox(this.ui, NAME, question, go);
    else go();
  }
  private forge(): void { this.work([], "Trang bị đã đầy dòng thuộc tính, xác định Kỳ Linh lại từ đầu?", (id) => game.forge(this.session, id, this.buys[0])); }
  private recast(): void {
    if (this.seen && game.linesOf(this.seen.thing).length === 0) return this.tell("Trang bị này chưa Kỳ Linh.");
    if (this.locks.every(Boolean)) return this.tell("Cần để lại ít nhất một dòng không khóa.");
    const { locks } = this;
    this.work(locks, "Dòng thuộc tính chưa khóa, xác nhận Trùng Chú?", (id) => game.recast(this.session, id, locks, this.buys[1]));
  }
}
