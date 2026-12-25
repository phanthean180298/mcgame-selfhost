/** "Pha Lê Ma Thuật" in the places of the original (MagicCrystalPanel, MagicCrystalCanvas): four pools on a page, the stock and the sum of all stats at the right. */
import "./crystalPanel.css";
import * as game from "../game/crystals.ts";
import type { CrystalData, Kind, Pool, PoolData } from "../game/crystals.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { crystalData, number } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, stepper, type Spot } from "./exact.ts";
import { panel } from "./frame.ts";
import { at, dropWindow, originalWindow, pager, showWindow, tick } from "./original.ts";

const SIZE = { width: 660, height: 530 };
const POOL_SPOTS = [[44, 96], [241, 96], [44, 281], [241, 281]] as const;
const [GREEN, RED, BLUE] = ["#00ff00", "#ff0000", "#00ffff"];
const FAILED = "Chưa làm được, hãy thử lại sau.";
const SHORT = "Bụi Ảo Năng không đủ";

export class CrystalPanel {
  private box: HTMLElement | undefined;
  private pools: readonly Pool[] = [];
  private data: CrystalData | undefined;
  private page = 0;
  private kind: Kind = "lasting";
  private isBusy = false;
  /** The number to fill in is kept for each pool while the window is drawn again. */
  private readonly wanted = new Map<number, number>();
  private readonly body = make("div");
  private readonly gains = make("div", "scroll crystal-gains");
  private readonly turner = pager((step) => { this.page = Math.max(0, Math.min(this.pages - 1, this.page + step)); this.draw(); });
  private readonly draw = (): void => { if (this.box && this.data) this.drawAll(this.data); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.listen("onInitMagicCrystalData", (value) => { if (!this.data || value === undefined) return; this.pools = game.poolsOf(value, this.data.pools.length); this.draw(); });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), "Chưa mở được Pha Lê Ma Thuật.");
  }
  private async open(): Promise<void> {
    this.data = await crystalData();
    if (this.box) return;
    if (this.pools.length === 0) this.pools = game.poolsOf({}, this.data.pools.length);
    const sky = at(Object.assign(make("img", "crystal-sky"), { src: `/art/icons/${this.data.sky}`, alt: "" }), 10, 38, 640, 470);
    this.box = originalWindow("Pha Lê Ma Thuật", SIZE, () => this.close(), sky, at(make("div", "well thin"), 444, 44, 200, 104), at(make("div", "well thin"), 444, 152, 200, 350),
      line("Thuộc tính tăng", [473, 160, 153, 20], { color: "#f9f900", align: "center", tag: "h3" }), at(this.gains, 454, 192, 184, 302), this.body, at(this.turner.view, 155, 465, 150, 23));
    this.session.selfChanged.add(this.draw);
    this.draw();
    showWindow(this.ui, this.box);
    game.askPools(this.session);
  }
  private close(): void {
    this.session.selfChanged.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private get pages(): number { return Math.ceil((this.data?.pools.length ?? 0) / game.PAGE); }
  private stock(key: string): number { return numberOf(this.session.self, key); }
  private act(asked: () => Promise<unknown>): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.draw();
    void attempt(this.session, this.tell, asked(), FAILED).finally(() => { this.isBusy = false; this.draw(); });
  }
  /** Everything that costs dust asks first, as in the original. */
  private pay(dust: number, what: string, title: string, asked: () => Promise<unknown>): void {
    if (this.stock(game.DUST) < dust) return this.tell(SHORT);
    askBox(this.ui, title, `Xác nhận tiêu hao ${dust} Bụi Ảo Năng để ${what}?`, title, () => this.act(asked));
  }

  private drawAll(data: CrystalData): void {
    const first = this.page * game.PAGE;
    const choices = (Object.keys(game.KINDS) as Kind[]).map((kind, index) => at(tick(`Dùng ${game.KINDS[kind].name}`, this.kind === kind, () => { this.kind = kind; this.draw(); }), 465, 105 + index * 19, 170, 20));
    this.body.replaceChildren(
      line(`Bụi Ảo Năng: ${number.format(this.stock(game.DUST))}`, [31, 54, 220, 21]), press("Quy tắc", [344, 52, 66, 22], "plain", () => this.showRules(data)),
      ...(Object.keys(game.KINDS) as Kind[]).map((kind, index) => line(`${game.KINDS[kind].name}: ${number.format(this.stock(game.KINDS[kind].stock))}`, [465, 60 + index * 20, 175, 21])), ...choices,
      ...data.pools.slice(first, first + game.PAGE).map((about, index) => this.poolBox(about, this.pools[first + index]!, first + index, POOL_SPOTS[index]!)));
    this.gains.replaceChildren(...data.pools.map((about, index) => {
      const pool = this.pools[index]!;
      return make("p", "", `${about.name} +${game.gain(pool.lasting + pool.weekly, pool, about)}`);
    }));
    this.turner.show(this.page, this.pages);
  }
  private poolBox(about: PoolData, pool: Pool, index: number, [left, top]: readonly [number, number]): HTMLElement {
    const [holds, dust] = about.steps[pool.level]!;
    const picture = at(Object.assign(make("img"), { src: `/art/icons/${about.picture}`, alt: about.name, title: about.name }), 5, 19, 50, 50);
    const filled = make("i");
    filled.style.transform = `scaleX(${pool.isOpen ? Math.min(1, (pool.lasting + pool.weekly) / holds) : 0})`;
    const words = (text: string, spot: Spot, color?: string, align: "left" | "right" = "left"): HTMLElement => line(text, spot, { align, ...(color ? { color } : {}) });
    const amounts = pool.isOpen ? [game.gain(pool.lasting, pool, about), game.gain(pool.weekly, pool, about)].map((one) => `+${one}`) : ["--", "--"];
    const shared = [picture, words("VV", [63, 21, 32, 18], GREEN), words("Tạm", [63, 42, 32, 18], RED), words(amounts[0]!, [96, 21, 78, 18], GREEN), words(amounts[1]!, [96, 42, 78, 18], RED),
      at(make("div", "crystal-bar", filled), 3, 75, 162, 14), words("Hồ NLg:", [3, 90, 46, 18], BLUE)];
    const box = at(make("section", "crystal-pool", ...shared, ...(pool.isOpen ? this.openParts(about, pool, index, holds, dust) : this.shutParts(about, index))), left, top, 175, 150);
    box.ariaLabel = about.name;
    return box;
  }
  private shutParts(about: PoolData, index: number): readonly HTMLElement[] {
    const open = press("Kích hoạt", [46, 118, 86, 20], "main", () => this.pay(about.cost, "kích hoạt thuộc tính này", "Kích hoạt", () => game.openPool(this.session, index)));
    open.disabled = this.isBusy;
    return [line("-- / --", [60, 90, 80, 18]), open];
  }
  private openParts(about: PoolData, pool: Pool, index: number, holds: number, dust: number): readonly HTMLElement[] {
    const amount = make("p", "crystal-amount", Object.assign(make("b", "", String(pool.lasting)), { title: "Vĩnh viễn" }), "+", Object.assign(make("em", "", String(pool.weekly)), { title: "Tạm thời" }), `/${holds}`);
    const most = Math.min(this.stock(game.KINDS[this.kind].stock), game.roomIn(pool, about));
    const field = stepper([5, 118, 55, 20], "Số pha lê muốn nạp", Math.min(this.wanted.get(index) ?? 0, most), most, (value) => { this.wanted.set(index, value); });
    const fill = press("Nạp", [62, 118, 50, 20], "main", () => this.fill(about, pool, index));
    const back = press("Thu hồi", [115, 118, 54, 20], "main", () => { if (pool.lasting + pool.weekly > 0) this.pay(1, "thu hồi Pha Lê trên thuộc tính này", "Thu hồi", () => game.emptyPool(this.session, index)); });
    const more = press("+", [143, 90, 24, 20], "pay", () => this.pay(dust, "tăng giới hạn thuộc tính này", "Tăng giới hạn", () => game.raisePool(this.session, index)));
    more.title = "Tăng giới hạn";
    for (const one of [fill, back, more]) one.disabled = this.isBusy;
    return [at(amount, 50, 90, 92, 18), field, fill, back, ...(dust > 0 ? [more] : [])];
  }
  private fill(about: PoolData, pool: Pool, index: number): void {
    const { stock, name } = game.KINDS[this.kind];
    if (this.stock(stock) < 1) return this.tell(`${name} không đủ`);
    if (game.roomIn(pool, about) < 1) return this.tell("Hồ năng lượng này đã đầy.");
    const amount = this.wanted.get(index) ?? 0;
    if (amount < 1) return this.tell("Hãy nhập số pha lê muốn nạp.");
    this.wanted.delete(index);
    this.act(() => game.fillPool(this.session, index, amount, this.kind));
  }
  private showRules({ rules }: CrystalData): void {
    const box = panel("Quy tắc", () => box.remove(), make("p", "crystal-rules", rules));
    this.ui.append(box);
  }
}
