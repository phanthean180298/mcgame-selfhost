/** "Lò Luyện Thần Bí" in the places of the original (MysteryFurnace): things of the bag on the first page, other stocks on the second. */
import "./furnacePanel.css";
import * as game from "../game/furnace.ts";
import type { FurnaceData } from "../game/furnace.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { inBag } from "../game/workshop.ts";
import { askBox, askPassword, attempt } from "./ask.ts";
import { furnaceData, number } from "./data.ts";
import { coloured } from "./colouredWords.ts";
import { make } from "./dom.ts";
import { line, press, stepper, tabsAt, told } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { SoulTraining } from "./soulTraining.ts";
import { tabRow } from "./tables.ts";

const NAME = "Lò Luyện Thần Bí";
const [SLOTS, ACROSS, ROWS] = [18, 6, 5];

export class FurnacePanel {
  private box: HTMLElement | undefined;
  private data: FurnaceData | undefined;
  private page: 0 | 1 = 0;
  private readonly turns: [number, number] = [0, 0];
  private chosen: ReadonlySet<number> = new Set();
  private counts: Readonly<Record<number, number>> = {};
  private isBusy = false;
  private turn = 0;
  private readonly body = make("div");
  private readonly total = line("", [15, 365, 320, 20], { align: "center", color: "#00ffff" });
  private readonly turner = pager((step) => { this.turns[this.page] += step; this.draw(); });
  private readonly soul: SoulTraining;

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.soul = new SoulTraining(session, ui, tell);
    session.thingsChanged.add(() => { if (this.box && this.page === 0) this.draw(); });
  }
  toggle(): void {
    if (this.box) { dropWindow(this.box); this.box = undefined; return; }
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    this.data = await furnaceData();
    if (this.box) return;
    [this.page, this.chosen, this.counts] = [0, new Set(), {}];
    const tabs = tabsAt(tabRow(NAME, [{ name: "Vật phẩm luyện" }, { name: "Lò Luyện Đặc Biệt" }], (index) => { this.page = index as 0 | 1; this.draw(); }), 25, 40, [100, 110]);
    this.box = originalWindow(NAME, { width: 350, height: 450 }, () => this.toggle(), tabs, at(make("div", "well"), 15, 59, 320, 375), this.body, this.total, at(this.turner.view, 101, 325),
      press("Lò luyện", [115, 390, 57, 23], "plain", () => this.melt()), press("Luyện hồn", [180, 390, 67, 23], "plain", () => this.soul.toggle()));
    this.box.classList.add("furnace");
    this.draw();
    showWindow(this.ui, this.box);
  }
  private draw(): void {
    const { rules } = this.data!;
    const place = make("div");
    this.body.replaceChildren(told(rules[this.page], [25, 70, 300, 100]), at(make("div", "well"), 25, 175, 300, 180),
      line(this.page === 0 ? "Chọn vật phẩm luyện" : "Nhập số lượng", [25, 183, 300, 20], { align: "center" }), place);
    if (this.page === 0) void this.drawItems(place); else this.drawStocks(place);
    this.sum();
  }
  private sum(): void {
    const [data, { things }] = [this.data!, this.session];
    const all = this.page === 0 ? game.sumOfItems([...this.chosen].flatMap((id) => things.get(id) ?? []), data) : game.sumOfStocks(this.counts, data);
    this.total.textContent = `Kết Tinh Thần Bí nhận：${number.format(all)}`;
  }
  private turned(all: number, each: number): number {
    const pages = Math.max(1, Math.ceil(all / each));
    this.turns[this.page] = Math.min(this.turns[this.page], pages - 1);
    this.turner.show(this.turns[this.page], pages);
    return this.turns[this.page] * each;
  }
  private async drawItems(place: HTMLElement): Promise<void> {
    const turn = ++this.turn;
    const all = [...this.session.things.values()].filter((thing) => inBag(thing) && game.worthOf(thing, this.data!) > 0).sort((one, two) => one.place - two.place);
    this.chosen = new Set(all.filter(({ id }) => this.chosen.has(id)).map(({ id }) => id));
    this.sum();
    const from = this.turned(all.length, SLOTS);
    const seen = await Promise.all(all.slice(from, from + SLOTS).map(see));
    if (turn !== this.turn) return;
    place.replaceChildren(...Array.from({ length: SLOTS }, (_, index) => {
      const one = seen[index];
      const button = slot(one?.item, one && (() => {
        const { id } = one.thing;
        this.chosen = this.chosen.has(id) ? new Set([...this.chosen].filter((other) => other !== id)) : new Set([...this.chosen, id]);
        button.ariaPressed = String(this.chosen.has(id));
        this.sum();
      }));
      at(button, 55 + (index % ACROSS) * 40, 205 + Math.floor(index / ACROSS) * 40);
      if (!one) return button;
      Object.assign(button, { ariaLabel: one.item.name, ariaPressed: String(this.chosen.has(one.thing.id)) });
      return hint(button, () => explain(one));
    }));
  }
  private drawStocks(place: HTMLElement): void {
    this.turn++;
    const { stocks } = this.data!;
    const from = this.turned(stocks.length, ROWS);
    place.replaceChildren(...stocks.slice(from, from + ROWS).flatMap(({ key, name, type }, index) => {
      const has = Math.floor(numberOf(this.session.self, key));
      const top = 205 + index * 22;
      const words = line("", [40, top, 184, 20]);
      words.replaceChildren(...coloured(`${name}{#00FF00| (Có: ${has})}`));
      return [words, stepper([228, top, 82, 20], name, Math.min(this.counts[type] ?? 0, has), has, (count) => { this.counts = { ...this.counts, [type]: count }; this.sum(); })];
    }));
  }
  private melt(): void {
    const [isItems, { things }] = [this.page === 0, this.session];
    const chosen = [...this.chosen].flatMap((id) => things.get(id) ?? []);
    if (isItems ? chosen.length === 0 : Object.values(this.counts).every((count) => count <= 0)) return this.tell(isItems ? "Chọn vật phẩm luyện" : "Nhập số lượng");
    askBox(this.ui, NAME, isItems ? "Sau khi luyện sẽ trừ đi vật phẩm chọn, xác nhận tiếp tục?" : "Sau khi luyện sẽ trừ đi 1 lượng tiền tương ứng, xác nhận tiếp tục?", () =>
      askPassword(this.ui, NAME, "Nhập mật khẩu cấp 2 để luyện.", (password) => {
        if (this.isBusy) return;
        this.isBusy = true;
        const done = isItems ? game.meltItems(this.session, chosen, password) : game.meltStocks(this.session, this.counts, password);
        void attempt(this.session, this.tell, done.then((crystals) => {
          [this.chosen, this.counts] = [new Set(), {}];
          this.tell(`Nhận ${number.format(crystals)} Kết Tinh Thần Bí.`);
        }), "Chưa luyện được.").finally(() => { this.isBusy = false; if (this.box) this.draw(); });
      }));
  }
}
