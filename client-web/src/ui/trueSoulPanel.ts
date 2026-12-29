/** "Chân Hồn Thần Thú" in the places of the original (PRSPanel): three trees to collect from, the tree of the soul, the forms, and the exchange of chips. The original drags chips; here a press moves them. */
import "./trueSoulPanel.css";
import { numberOf } from "../game/hero.ts";
import { haveOf } from "../game/mount.ts";
import type { Session } from "../game/session.ts";
import * as game from "../game/trueSoul.ts";
import type { Form, Gain, SoulTree, SoulTreeData, Stacks } from "../game/trueSoul.ts";
import { askBox, attempt } from "./ask.ts";
import { number, trueSoulData } from "./data.ts";
import { coloured } from "./colouredWords.ts";
import { make } from "./dom.ts";
import { line, press, tabsAt } from "./exact.ts";
import { Figure } from "./figure.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const NAME = "Chân Hồn Thần Thú";
const PAGES = ["Cây Chân Hồn", "Thăng Cấp", "Thần Hóa", "Đổi Thần Dụ"] as const;
/** Middle of the ten balls of the tree. */
const NODES: readonly (readonly [number, number])[] = [[219, 372], [262, 336], [219, 307], [166, 281], [128, 239], [180, 207], [235, 181], [288, 158], [265, 128], [214, 95]];
const [NODE, TOP_NODE] = [30, 55];
const COLLECT = [{ call: "freePRSCollect", name: "Thu thập miễn phí", left: 24, gold: 0, words: "" }, { call: "goldPRSCollect", name: "Dùng vàng thu thập", left: 226, gold: 148, words: "1 lần" }, { call: "goldPRSCollectThree", name: "Thu thập 6 lần", left: 429, gold: 888, words: "6 lần" }] as const;
const [FORMS, FORM_LEFT, FIGURE_WIDTH, FIGURE_HEIGHT] = [3, [34, 174, 314], 130, 150] as const;
const [OFFERS, OFFER_TOP] = [5, [110, 176, 241, 303, 364]] as const;
const [BAG_PAGE, BAG_LEFT, BAG_TOP] = [10, [351, 393, 434.5, 476.5, 518.5], [317, 356]] as const;
const [TO_EXCHANGE, TO_BAG] = [1, 2];
const pictureOf = (path: string): string => `/art/icons/${path}`;

export class TrueSoulPanel {
  private box: HTMLElement | undefined;
  private data: SoulTreeData | undefined;
  private soul: SoulTree | undefined;
  private page = 0;
  private isSpecial = false;
  private readonly turned = { forms: 0, offers: 0, bag: 0 };
  private readonly body = make("div");
  private readonly figures = Array.from({ length: FORMS }, () => new Figure(FIGURE_WIDTH, FIGURE_HEIGHT));
  private readonly turners = { forms: this.turner("forms"), offers: this.turner("offers"), bag: this.turner("bag") };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.listen("updatePRSPanel", (news) => { if (news) this.learn(game.soulTreeOf(news)); });
    session.listen("updatePRSChipBag", (news) => { if (this.soul) this.learn({ ...this.soul, bag: game.stacksOf(news) }); });
    session.listen("updatePRSExcBag", (news) => { if (this.soul) this.learn({ ...this.soul, exchange: game.stacksOf(news) }); });
    session.listen("onReplacePRSShow", (news) => { if (this.soul && news && typeof news === "object" && "prsUseId" in news) this.learn({ ...this.soul, worn: Number(news.prsUseId) || 0 }); });
    session.listen("onGetPRSChip", (news) => {
      const { id, num } = (news ?? {}) as { id?: number; num?: number };
      const chip = this.data?.chips.find((one) => one.id === Number(id));
      if (chip) tell(`Nhận: ${chip.name} x${num ?? 1}`);
    });
    session.selfChanged.add(() => { if (this.box) this.draw(); });
  }
  private get me(): number { return numberOf(this.session.self, "id"); }
  private turner(which: "forms" | "offers" | "bag"): ReturnType<typeof pager> { return pager((step) => { this.turned[which] += step; this.draw(); }); }
  private learn(soul: SoulTree): void { this.soul = soul; if (this.box) this.draw(); }
  toggle(): void {
    if (this.box) { dropWindow(this.box); this.box = undefined; return; }
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    const [data, answer] = await Promise.all([trueSoulData(), this.session.ask("initPRSPanel", this.me)]);
    if (this.box) return;
    [this.data, this.soul, this.page] = [data, game.soulTreeOf(answer), 0];
    this.dropEnded(this.soul);
    this.box = originalWindow(NAME, { width: 640, height: 490 }, () => this.toggle(), tabsAt(tabRow(NAME, PAGES.map((name) => ({ name })), (page) => { this.page = page; this.draw(); }), 19, 36, [112, 112, 112, 112]), at(make("div", "well"), 11, 60, 620, 420), this.body);
    this.box.classList.add("true-soul");
    this.draw();
    showWindow(this.ui, this.box);
  }
  /** The server keeps a borrowed form until it is told that its time is over. */
  private dropEnded({ ends }: SoulTree): void {
    const over = [...ends].filter(([, end]) => end <= Date.now()).map(([id]) => [String(id), id] as const);
    if (over.length > 0) this.session.sendOnly("updateActivePRSShow", Object.fromEntries(over));
  }
  private draw(): void {
    const [data, soul] = [this.data!, this.soul!];
    this.body.replaceChildren(...[this.collectPage, this.treePage, this.formPage, this.chipPage][this.page]!.call(this, data, soul));
  }
  private image(path: string, left: number, top: number, width: number, height: number): HTMLElement { return at(Object.assign(make("img"), { src: pictureOf(path), alt: "" }), left, top, width, height); }
  private have(key: string): string { return number.format(numberOf(this.session.self, key)); }

  private collectPage({ pictures, rules }: SoulTreeData): readonly HTMLElement[] {
    return [this.image(pictures.ground, 14, 63, 612, 400), ...COLLECT.flatMap(({ call, name, left, gold, words }, index) => [this.image(pictures.collect[index]!, left, 101, 195, 255),
      press(name, [left + 32, 325, 130, 23], "plain", () => (gold ? askBox(this.ui, NAME, `Xác nhận dùng ${gold} Vàng để thu thập ${words}?`, () => this.session.sendOnly(call, this.me)) : this.session.sendOnly(call, this.me)))]),
      line(`Lộ Thu Thập: ${this.have("realSoulWater")}`, [30, 70, 180, 20]), line(`Chân Hồn Thạch: ${this.have("realSoulStone")}`, [430, 70, 190, 20], { align: "right" }),
      at(make("div", "shade"), 20, 360, 600, 112), at(make("p", "soul-rules scroll", ...coloured(rules)), 28, 365, 586, 102)];
  }
  private gainsAt(title: string, sum: ReadonlyMap<number, number>, { pictures, names }: SoulTreeData): readonly HTMLElement[] {
    return [this.image(pictures.side, 454, 70, 165, 400), at(make("div", "shade"), 454, 70, 165, 400), line(title, [454, 83, 165, 20], { align: "center", color: "#ffd700", size: 14 }), at(make("hr", "thin"), 461, 110, 150, 1),
      ...game.PROPS.map((prop, index) => line(`${names[prop]} + ${game.amountWords(prop, sum.get(prop) ?? 0)}`, [461, 121 + index * 20, 152, 20]))];
  }
  private tipOf(title: string, gains: readonly Gain[], state: string, more = ""): HTMLElement {
    return make("p", "", [title, state, ...gains.map(([prop, amount]) => `${this.data!.names[prop]} + ${game.amountWords(prop, amount)}`), ...(more ? [more] : [])].join("\n"));
  }
  private treePage(data: SoulTreeData, { level }: SoulTree): readonly HTMLElement[] {
    const { tree, pictures } = data;
    const part = game.partOf(level, tree.length);
    const next = tree[level];
    const nodes = NODES.map(([x, y], index) => {
      const own = part * game.TREE_PART + index + 1;
      const isTop = index === game.TREE_PART - 1;
      const size = isTop ? TOP_NODE : NODE;
      const node = at(make("i", "soul-node"), x - size / 2, y - size / 2, size, size);
      node.style.backgroundImage = `url("${pictureOf(isTop ? pictures.tops[part]! : own === level ? pictures.now : own < level ? pictures.light : pictures.dark)}")`;
      return hint(node, () => this.tipOf(`Cấp ${own}: Kích hoạt nhận Thuộc tính tăng`, tree[own - 1]!.gains, own <= level ? "Đã kích hoạt" : "Chưa kích hoạt"));
    });
    const up = press("Thăng cấp", [196, 432, 74, 23], "plain", () => this.session.sendOnly("addSoulTreeLvl", this.me));
    up.disabled = !next;
    return [this.image(pictures.trees[part]!, 16, 70, 430, 390), ...nodes, at(make("div", "shade"), 120, 387, 230, 42), line(`Cấp ${level}/${tree.length}`, [24, 76, 120, 22], { size: 14, color: "#ffd700" }),
      line(next ? `Chân Hồn Thạch cần: ${number.format(next.cost)}` : "Cây Chân Hồn đã đạt cấp cao nhất", [130, 388, 210, 20]), line(`Chân Hồn Thạch có: ${this.have("realSoulStone")}`, [130, 407, 210, 20]), up,
      ...this.gainsAt("Thuộc tính tăng", game.sumOf(tree.slice(0, level).map(({ gains }) => gains)), data)];
  }
  private formPage(data: SoulTreeData, soul: SoulTree): readonly HTMLElement[] {
    const all = data.forms.filter((one) => one.isSpecial === this.isSpecial);
    const pages = Math.ceil(all.length / FORMS);
    this.turned.forms = Math.min(Math.max(0, this.turned.forms), pages - 1);
    this.turners.forms.show(this.turned.forms, pages);
    const here = all.slice(this.turned.forms * FORMS, (this.turned.forms + 1) * FORMS);
    const kinds = [["Hóa Nữ Thần", false, 22, 83], ["Hóa Thần Đặc Biệt", true, 110, 113]] as const;
    return [at(make("div", "shade"), 14, 66, 434, 262), ...kinds.map(([name, isSpecial, left, width]) => press(name, [left, 70, width, 23], this.isSpecial === isSpecial ? "plain" : "plain", () => { [this.isSpecial, this.turned.forms] = [isSpecial, 0]; this.draw(); })),
      line("Hình Dạng Hóa Thần", [235, 72, 205, 20], { align: "center", color: "#ffd700", size: 14 }), ...here.flatMap((form, index) => this.formAt(form, index, soul)), at(this.turners.forms.view, 157, 302),
      at(make("div", "shade"), 16, 332, 432, 138), at(make("p", "soul-rules scroll", ...coloured(data.formRules)), 24, 337, 418, 128), ...this.gainsAt("Thuộc tính tăng", game.sumOf(data.forms.filter(({ id }) => soul.forms.has(id)).map(({ gains }) => gains)), data)];
  }
  private formAt(form: Form, index: number, soul: SoulTree): readonly HTMLElement[] {
    const left = FORM_LEFT[index]!;
    const figure = this.figures[index]!;
    figure.show(form.look, 0);
    const [isOwn, isWorn] = [soul.forms.has(form.id), soul.worn === form.id];
    const have = form.isSpecial ? haveOf(this.session.things, form.need) : game.chipsOf(soul.bag, form.need);
    const state = isWorn ? "Đang dùng" : isOwn ? "Đã kích hoạt" : `${form.isSpecial ? "Vật phẩm" : "Mảnh Vỡ"} (${have}/${form.count})`;
    const end = soul.ends.get(form.id);
    const [name, call] = isWorn ? ["Hủy bỏ", "cancelPRSShow"] as const : isOwn ? ["Hóa thân", "replacePRSShow"] as const : ["Kích hoạt", form.isSpecial ? "activePRSShowSpe" : "activePRSShow"] as const;
    const place = hint(at(make("div", "form-figure", figure.view), left, 112, FIGURE_WIDTH, FIGURE_HEIGHT), () => this.tipOf(form.name, form.gains, state, end ? game.leftWords(end - Date.now()) : ""));
    return [line(form.name, [left, 95, FIGURE_WIDTH, 18], { align: "center", color: "#ff9cff" }), place, line(state, [left, 257, FIGURE_WIDTH, 18], { align: "center", color: isWorn ? "#00ffff" : isOwn ? "#5dff5d" : "#ff7a7a" }),
      press(name, [left + 27, 276, 76, 23], "plain", () => this.session.sendOnly(call, this.me, form.id))];
  }
  private chipSlot(stacks: Stacks, place: number, move: () => void): HTMLElement {
    const own = stacks.get(place);
    const chip = own && this.data!.chips.find(({ id }) => id === own.chip);
    if (!own || !chip) return slot(undefined);
    const button = slot({ name: chip.name, picture: pictureOf(chip.picture), quality: "orange", count: own.count }, move);
    button.ariaLabel = chip.name;
    return hint(button, () => make("p", "", `${chip.name}\nThu thập 10 có thể kích hoạt hình dạng Chân Hồn tương ứng`));
  }
  private move(from: number, to: number | undefined, way: number): void {
    if (to === undefined) return this.tell(way === TO_EXCHANGE ? "Đã đặt đủ 3 mảnh." : "Túi mảnh vỡ đã đầy.");
    this.session.sendOnly("movePRSChip", this.me, from, to, way);
  }
  private chipPage(data: SoulTreeData, soul: SoulTree): readonly HTMLElement[] {
    const { turned, turners } = this;
    const offerPages = Math.ceil(data.chips.length / OFFERS);
    turned.offers = Math.min(Math.max(0, turned.offers), offerPages - 1);
    turners.offers.show(turned.offers, offerPages);
    const bagPages = Math.max(1, Math.ceil(Math.max(0, ...soul.bag.keys()) / BAG_PAGE));
    turned.bag = Math.min(Math.max(0, turned.bag), bagPages - 1);
    turners.bag.show(turned.bag, bagPages);
    const offers = data.chips.slice(turned.offers * OFFERS, (turned.offers + 1) * OFFERS).map((chip, index) => at(make("div", "shade", at(this.chipSlot(new Map([[1, { chip: chip.id, count: 1 }]]), 1, () => undefined), 8, 13, 34, 34), line(chip.name, [48, 8, 148, 20]), line(`K.Tinh T.Dụ: ${number.format(chip.cost)}`, [48, 32, 98, 20]),
      press("Đổi", [148, 32, 46, 22], "plain", () => askBox(this.ui, "Đổi Thần Dụ", `Dùng ${number.format(chip.cost)} Kết Tinh Thần Dụ đổi ${chip.name}?`, () => this.session.sendOnly("exchangePRSChip", this.me, chip.id)))), 49, OFFER_TOP[index]!, 200, 60));
    const swap = (call: string) => (): void => { if (soul.exchange.size < game.EXCHANGE_PLACES) return this.tell("Cần đặt 3 Mảnh Vỡ khác nhau để đổi."); this.session.sendOnly(call, this.me); };
    return [at(make("div", "well thin"), 19, 67, 260, 400), line(`Kết Tinh Thần Dụ có：${this.have("realSoulCrystal")}`, [30, 77, 168, 20]), press("Cách nhận", [200, 76, 72, 22], "plain", () => this.tellHelp(data)), ...offers, at(turners.offers.view, 75, 432),
      at(make("div", "well thin"), 286, 67, 335, 182), line("Đổi Mảnh Vỡ", [297, 85, 315, 23], { align: "center", color: "#ffd700", size: 14 }), line("3 mảnh khác nhau có thể đổi 1 mảnh mới ngẫu nhiên", [297, 118, 315, 18], { align: "center" }),
      ...[386, 439, 490].map((left, index) => at(this.chipSlot(soul.exchange, index + 1, () => this.move(index + 1, game.freePlace(soul.bag, game.BAG_PLACES), TO_BAG)), left, 157, 34, 34)),
      press("Đổi", [378, 214, 50, 23], "plain", swap("swapPRSChip")), press("Đổi Nhanh", [460, 214, 74, 23], "plain", swap("swapPRSChipTimes")),
      at(make("div", "well thin"), 286, 256, 335, 211), line("Mảnh Vỡ Thần Dụ", [297, 268, 315, 23], { align: "center", color: "#ffd700", size: 14 }),
      ...Array.from({ length: BAG_PAGE }, (_, index) => { const place = turned.bag * BAG_PAGE + index + 1; return at(this.chipSlot(soul.bag, place, () => this.move(place, game.freePlace(soul.exchange, game.EXCHANGE_PLACES), TO_EXCHANGE)), BAG_LEFT[index % BAG_LEFT.length]!, BAG_TOP[Math.floor(index / BAG_LEFT.length)]!, 34, 34); }), at(turners.bag.view, 379, 410)];
  }
  private tellHelp({ crystalHelp }: SoulTreeData): void {
    const away = (): void => dropWindow(box);
    const box = originalWindow("Cách nhận", { width: 330, height: 170 }, away, at(make("p", "soul-rules", ...coloured(crystalHelp)), 16, 44, 298, 90), press("OK", [130, 136, 70, 23], "plain", away));
    box.classList.add("true-soul");
    showWindow(this.ui, box);
  }
}
