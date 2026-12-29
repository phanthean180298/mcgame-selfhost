/** "Thu thập" in the places of the original (ProductPanel): what is gathered with gloves, the bar of one try, the medicine for mana, and the gloves. The server tries again and again until the window closes. */
import "./productPanel.css";
import { dict } from "../game/battle.ts";
import { hindrance, useOf } from "../game/bag.ts";
import { isGlove, isThirsty, outcomeOf, withTools, wornGlove, type GatherData, type Outcome } from "../game/gathering.ts";
import { isWithin, Places, type Owned } from "../game/items.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { attempt, showBox } from "./ask.ts";
import type { BagPanel } from "./bagPanel.ts";
import { sample } from "./bench.ts";
import { takesDrops } from "./carry.ts";
import { gatherData, itemRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { fill, line, press, told } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const NAME = "Thu thập";
const SIZE = { width: 300, height: 411 };
const PLACE = 34;
const GLOVE_SHOP = 32;
/** One second lies between the start of a try and the bar, and after its end. */
const PAUSE = 1000;
const STEP = 100;
const NO_LIMIT = 9999;
const NO_GLOVE = "Bạn chưa mang găng tay thu thập, không thể đào, vui lòng đeo găng vào. Nếu chưa có găng, vui lòng mua tại shop.";
const [PLAIN, GOOD, BAD, WAITS] = ["#ffffff", "#9999ff", "#ff9999", "#99ff99"];
const GOLD = { size: 14, color: "#e6a84d" } as const;

export class ProductPanel {
  private box: HTMLElement | undefined;
  private data: GatherData | undefined;
  private npc = 0;
  private glove = 0;
  private count = 0;
  private timer = 0;
  private beat = 0;
  /** Answers for an earlier place or gloves come too late. */
  private turn = 0;
  private readonly info = line("", [62, 43, 190, 20], { align: "center" });
  private readonly got = line("", [60, 61, 108, 20], { color: "#5eb0fd" });
  private readonly left = line("", [170, 61, 103, 20], { align: "right" });
  private readonly fill = make("i");
  private readonly slots = make("div");
  private readonly thing = make("div");
  private readonly look = (): void => { this.follow(); this.drawSlots(); };
  private readonly drawSlotsAgain = (): void => this.drawSlots();

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly bag: BagPanel, private readonly tell: (words: string) => void) {
    session.listen("productInit", (value) => { void this.open(value ?? null).catch((error: unknown) => tell(wordsOf(error))); });
    session.listen("onProduct", (value) => { if (this.box) this.result(value); });
  }
  /** The character stands still as long as the window is open. */
  get isOpen(): boolean { return this.box !== undefined; }

  private async open(value: Value): Promise<void> {
    const { nid, iid, tools } = dict(value);
    this.data = withTools(await gatherData(), tools);
    this.halt();
    [this.npc, this.count] = [Number(nid), 0];
    if (!this.box) this.build();
    showWindow(this.ui, this.box!);
    this.say("Chờ thu thập", WAITS);
    this.showGot();
    this.showLeft(0);
    this.drawSlots();
    void this.drawThing(Number(iid)).catch((error: unknown) => console.warn("The picture of the material is missing.", error));
    this.glove = wornGlove(this.data, this.session.things)?.id ?? 0;
    if (this.glove === 0) return showBox(this.ui, NAME, NO_GLOVE);
    await this.ready();
  }
  private build(): void {
    const { session } = this;
    const [unlimited, limited] = this.data!.rules;
    const share = Object.assign(at(make("input", "product-share"), 64, 160, 209, 16), { type: "range", min: "0", max: "100", ariaLabel: "Thiết lập hồi MP" });
    share.value = String(numberOf(session.settings, "p1"));
    share.addEventListener("change", () => this.save({ p1: Number(share.value) }));
    hint(share, () => `${share.value}%`);
    this.box = originalWindow(NAME, SIZE, () => this.close(), this.thing, this.info, this.got, this.left, at(make("div", "product-bar", this.fill), 25, 88, 248, 10),
      line("Thiết lập hồi MP", [103, 121, 95, 19], { align: "center" }), line("0%", [70, 146, 50, 20], GOLD), line("100%", [222, 146, 50, 20], { ...GOLD, align: "right" }), share, this.slots,
      press("Mua găng", [205, 203, 70, 19], "pay", () => session.onShop(GLOVE_SHOP)), told(numberOf(session.self, "maxActpoint") === NO_LIMIT ? unlimited : limited, [19, 244, 263, 148]));
    this.box.classList.add("product");
    session.thingsChanged.add(this.look);
    session.settingsChanged.add(this.drawSlotsAgain);
  }
  close(): void {
    if (!this.box) return;
    this.halt();
    this.cancel();
    this.session.thingsChanged.delete(this.look);
    this.session.settingsChanged.delete(this.drawSlotsAgain);
    dropWindow(this.box);
    this.box = undefined;
  }
  private cancel(): void { this.session.sendOnly("onProductCancel"); }
  private halt(): void {
    this.turn += 1;
    clearTimeout(this.timer);
    clearInterval(this.beat);
    this.fill.style.transform = "scaleX(0)";
  }
  private say(words: string, color = PLAIN): void { fill(this.info, words, 190); this.info.style.color = color; }
  private showGot(): void { fill(this.got, `Lần này nhận được: ${this.count}`, 108); }
  private showLeft(count: number): void { fill(this.left, `Tài nguyên còn lại: ${count}`, 103); }

  private async ready(): Promise<void> {
    this.halt();
    const { turn } = this;
    this.say("Phát hiện điểm thu thập nguyên liệu");
    const answer = outcomeOf(await this.session.askPlain("onProductReady", { npcId: this.npc, gloveId: this.glove }));
    if (turn !== this.turn || !this.box) return;
    if (answer.kind !== "got") return this.refuse(answer);
    if (answer.left !== undefined) this.showLeft(answer.left);
    this.again();
  }
  /** The bar of the next try. */
  private again(): void {
    this.halt();
    this.timer = window.setTimeout(() => {
      this.say("Đang thu thập...");
      const glove = this.session.things.get(this.glove);
      const time = (this.data?.gloves[glove?.template ?? 0]?.[0] ?? 0) * 1000;
      const start = performance.now();
      this.beat = window.setInterval(() => {
        const share = time > 0 ? Math.min(1, (performance.now() - start) / time) : 1;
        this.fill.style.transform = `scaleX(${share})`;
        if (share === 1) clearInterval(this.beat);
      }, STEP);
    }, PAUSE);
  }
  private result(value: Value | undefined): void {
    this.drink();
    const answer = outcomeOf(value);
    if (answer.kind === "refused") return this.refuse(answer);
    if (answer.kind === "failed") { this.say("Thu thập thất bại.", BAD); return this.again(); }
    this.say("Thu thập thành công!", GOOD);
    this.count += 1;
    this.showGot();
    if (answer.left === undefined) return this.again();
    this.showLeft(answer.left);
    if (answer.left <= 0) this.close(); else this.again();
  }
  private refuse(answer: Outcome): void {
    this.halt();
    this.say("Thu thập thất bại.", BAD);
    if (answer.kind === "refused") showBox(this.ui, NAME, answer.words);
    this.cancel();
  }
  /** The chosen medicine is drunk between two tries when the mana is low. */
  private drink(): void {
    const { session } = this;
    const { thing } = session.pileOf(numberOf(session.settings, "pid"));
    if (thing && isThirsty(numberOf(session.self, "currentMp"), numberOf(session.self, "finalMp"), numberOf(session.settings, "p1"))) void attempt(session, this.tell, session.use(thing.id, 1, false), "Chưa dùng được thuốc MP.");
  }
  /** Other gloves start the work anew; without gloves it stops. */
  private follow(): void {
    if (!this.box || !this.data) return;
    const worn = wornGlove(this.data, this.session.things)?.id ?? 0;
    if (worn === this.glove) return;
    this.glove = worn;
    if (worn !== 0) return void this.ready().catch((error: unknown) => this.tell(wordsOf(error)));
    this.halt();
    this.cancel();
  }
  private save(changes: Readonly<Record<string, number>>): void { void attempt(this.session, this.tell, this.session.setOptions(changes), "Chưa lưu được thiết lập."); }

  private async drawThing(template: number): Promise<void> {
    const seen = await see(sample(false, template));
    if (this.box) this.thing.replaceChildren(at(hint(slot(seen.item), () => explain(seen)), 24, 45, PLACE, PLACE));
  }
  private drawSlots(): void { this.fillSlots().catch((error: unknown) => console.warn("A place could not be drawn.", error)); }
  private async fillSlots(): Promise<void> {
    if (!this.box || !this.data) return;
    const { session } = this;
    const [drug, glove] = [numberOf(session.settings, "pid"), wornGlove(this.data, session.things)];
    const pile = session.pileOf(drug);
    const [medicine, gloves] = await Promise.all([drug > 0 ? see(pile.thing ?? sample(false, drug)) : undefined, glove && see(glove)]);
    if (!this.box) return;
    const drugSlot = medicine ? hint(slot({ ...medicine.item, count: pile.count }, () => this.bag.show(this.box)), () => explain(medicine)) : slot(undefined, () => this.bag.show(this.box));
    if (medicine) drugSlot.classList.toggle("none", pile.count === 0); else drugSlot.append(make("small", "", "Thuốc\nMP"));
    const gloveSlot = gloves ? hint(slot(gloves.item, () => this.bag.show(this.box)), () => explain(gloves)) : slot(undefined, () => this.bag.show(this.box));
    if (!gloves) gloveSlot.append(make("small", "", "Găng tay\nThu thập"));
    takesDrops(drugSlot, (from) => this.fromBag(from, (thing) => void this.putDrug(thing)));
    takesDrops(gloveSlot, (from) => this.fromBag(from, (thing) => void this.putGlove(thing)));
    this.slots.replaceChildren(at(drugSlot, 24, 146, PLACE, PLACE), at(gloveSlot, 24, 190, PLACE, PLACE));
  }
  private fromBag(from: number, done: (thing: Owned) => void): void {
    const thing = isWithin(from, Places.bag) ? [...this.session.things.values()].find(({ place }) => place === from) : undefined;
    if (thing) done(thing);
  }
  private async putDrug(thing: Owned): Promise<void> {
    const row = await itemRow(thing.equipment, thing.template);
    if (!thing.equipment && row && useOf(thing, row[6], row[7])) this.save({ pid: thing.template });
  }
  private async putGlove(thing: Owned): Promise<void> {
    const row = await itemRow(thing.equipment, thing.template);
    if (!this.data || !row || !isGlove(this.data, thing)) return;
    const stop = hindrance(this.session.self, row[3], row[5]);
    if (stop) return this.tell(stop);
    await attempt(this.session, this.tell, this.session.wear(thing.id), "Chưa mặc được.");
  }
}
