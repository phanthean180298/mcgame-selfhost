/** "Chân Hồn Thần Thú" in the places of the original (PRSPanel): three trees to collect from, the tree of the soul, the forms, and the exchange of chips. A press moves a chip as dragging does. */
import "./trueSoulPanel.css";
import { numberOf } from "../game/hero.ts";
import { haveOf } from "../game/mount.ts";
import type { Session } from "../game/session.ts";
import * as game from "../game/trueSoul.ts";
import type { Form, Gain, SoulTree, SoulTreeData, Stacks } from "../game/trueSoul.ts";
import { askBox, attempt, showBox } from "./ask.ts";
import { itemRow, number, trueSoulData } from "./data.ts";
import { coloured } from "./colouredWords.ts";
import { make } from "./dom.ts";
import { line, lines, link, press, rule, tabsAt } from "./exact.ts";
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
const COLLECT = [{ call: "freePRSCollect", name: "Thu thập miễn phí", left: 24, button: [83, 130], gold: 0, words: "" }, { call: "goldPRSCollect", name: "Dùng vàng thu thập", left: 226, button: [293, 117], gold: 148, words: "1 lần" }, { call: "goldPRSCollectThree", name: "Thu thập 6 lần", left: 429, button: [495, 88], gold: 888, words: "6 lần" }] as const;
const [FORMS, FORM_LEFT, FORM_BUTTON] = [3, [34, 174, 314], [66, 211, 352]] as const;
/** The figures stand on the lights of the picture in their own size. */
const FIGURE = { width: 200, height: 170, left: -39, top: 73 } as const;
const [DONE, NOT_DONE] = ["{#00FF00|Đã kích hoạt}", "{#FF0000|Chưa kích hoạt}"];
const [OFFERS, OFFER_TOP] = [5, [110, 176, 241, 303, 364]] as const;
const [BAG_PAGE, BAG_LEFT, BAG_TOP] = [10, [351, 393, 434.5, 476.5, 518.5], [317, 356]] as const;
const [TO_EXCHANGE, TO_BAG] = [1, 2];
/** The original leaves a gap behind the shorter names. */
const WIDE: ReadonlySet<number> = new Set([59, 60, 62, 63]);
const pictureOf = (path: string): string => `/art/icons/${path}`;

export class TrueSoulPanel {
  private box: HTMLElement | undefined;
  private data: SoulTreeData | undefined;
  private soul: SoulTree | undefined;
  private page = 0;
  private isSpecial = false;
  private readonly turned = { forms: 0, offers: 0, bag: 0 };
  private readonly body = make("div");
  private readonly figures = Array.from({ length: FORMS }, () => new Figure(FIGURE.width, FIGURE.height, 1));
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
  /** The things that open the special forms, by their number. */
  private names: ReadonlyMap<number, string> = new Map();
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
    const needed = await Promise.all(data.forms.filter((one) => one.isSpecial).map(async ({ need }) => [need, (await itemRow(false, need))?.[0] ?? "Vật phẩm"] as const));
    if (this.box) return;
    this.names = new Map(needed);
    [this.data, this.soul, this.page] = [data, game.soulTreeOf(answer), 0];
    this.dropEnded(this.soul);
    this.box = originalWindow(NAME, { width: 640, height: 490 }, () => this.toggle(), tabsAt(tabRow(NAME, PAGES.map((name) => ({ name })), (page) => { this.page = page; this.draw(); }), 19, 36, [120, 120, 120, 120]), at(make("div", "well"), 11, 60, 620, 405), this.body);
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
    return [this.image(pictures.ground, 14, 63, 612, 400), ...COLLECT.flatMap(({ call, name, left, button: [from, width], gold, words }, index) => [this.image(pictures.collect[index]!, left, 101, 195, 255), at(make("div", "well"), left - 3, 98, 200, 260),
      press(gold ? name : `${name}(${this.have("realSoulWater")})`, [from, 325, width, 23], "plain", () => (gold ? askBox(this.ui, NAME, `Xác nhận dùng ${gold} Vàng để thu thập ${words}`, () => this.session.sendOnly(call, this.me)) : this.session.sendOnly(call, this.me)))]),
      line("Chân Hồn Thạch", [451, 70, 96, 20]), line(this.have("realSoulStone"), [552, 70, 72, 20]), at(make("div", "well"), 20, 358, 605, 105), this.rules(rules, 30, 366, 590, 92)];
  }
  private rules(words: string, left: number, top: number, width: number, height: number): HTMLElement {
    const element = lines(words, [left, top, width, height]);
    element.classList.add("scroll");
    return element;
  }
  private gainsAt(sum: ReadonlyMap<number, number>, { names }: SoulTreeData): readonly HTMLElement[] {
    return [line("Thuộc tính tăng", [510, 83, 100, 20], { color: "#ffff00" }), rule(461, 110, 150),
      ...game.PROPS.map((prop, index) => line(`${names[prop]}${WIDE.has(prop) ? "" : "\u2003\u2003"} + ${game.amountWords(prop, sum.get(prop) ?? 0)}`, [461, 123 + index * 20, 156, 20], { color: "#00ffff" }))];
  }
  private tipOf(title: string, gains: readonly Gain[], state: string, more = ""): HTMLElement {
    return make("p", "", ...coloured([title, state, ...gains.map(([prop, amount]) => `${this.data!.names[prop]} + ${game.amountWords(prop, amount)}`), ...(more ? [`{#00FFFF|${more}}`] : [])].join("\n")));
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
      return hint(node, () => this.tipOf("Kích hoạt nhận Thuộc tính tăng", tree[own - 1]!.gains, own <= level ? DONE : NOT_DONE));
    });
    const up = press("Thăng cấp", [197, 426, 66, 23], "plain", () => this.session.sendOnly("addSoulTreeLvl", this.me));
    up.disabled = !next;
    const blue = { color: "#00ffff" } as const;
    return [this.image(pictures.trees[part]!, 18, 71, 424, 384), at(make("div", "well"), 15, 68, 430, 390), ...nodes,
      line("Chân Hồn Thạch cần", [135, 387, 112, 20], blue), line(String(tree[level - 1]!.cost), [249, 387, 80, 20], blue), line("Chân Hồn Thạch có", [135, 404, 112, 20], blue), line(String(numberOf(this.session.self, "realSoulStone")), [249, 404, 80, 20], blue), up,
      this.image(pictures.side, 454, 70, 165, 382), at(make("div", "well"), 451, 67, 170, 390), ...this.gainsAt(game.sumOf(tree.slice(0, level).map(({ gains }) => gains)), data)];
  }
  private formPage(data: SoulTreeData, soul: SoulTree): readonly HTMLElement[] {
    const all = data.forms.filter((one) => one.isSpecial === this.isSpecial);
    const pages = Math.ceil(all.length / FORMS);
    this.turned.forms = Math.min(Math.max(0, this.turned.forms), pages - 1);
    this.turners.forms.show(this.turned.forms, pages);
    const here = all.slice(this.turned.forms * FORMS, (this.turned.forms + 1) * FORMS);
    const kinds = [["Hóa Nữ Thần", false, 22, 81], ["Hóa Thần Đặc Biệt", true, 116, 110]] as const;
    return [this.image(data.pictures.pods, 14, 63, 612, 400), at(make("div", "well"), 11, 60, 620, 405), ...kinds.map(([name, isSpecial, left, width]) => press(name, [left, 68, width, 23], "plain", () => { [this.isSpecial, this.turned.forms] = [isSpecial, 0]; this.draw(); })),
      line("Hình Dạng Hóa Thần", [273, 71, 120, 20], { color: "#ffff00" }), ...here.flatMap((form, index) => this.formAt(form, index, soul)), at(this.turners.forms.view, 157, 300),
      this.rules(data.formRules, 26, 335, 423, 122), ...this.gainsAt(game.sumOf(data.forms.filter(({ id }) => soul.forms.has(id)).map(({ gains }) => gains)), data)];
  }
  private formAt(form: Form, index: number, soul: SoulTree): readonly HTMLElement[] {
    const left = FORM_LEFT[index]!;
    const figure = this.figures[index]!;
    figure.show(form.look, 0);
    const [isOwn, isWorn] = [soul.forms.has(form.id), soul.worn === form.id];
    const have = form.isSpecial ? haveOf(this.session.things, form.need) : game.chipsOf(soul.bag, form.need);
    const state = isWorn ? "{#00FFFF|Đang dùng}" : isOwn ? DONE : `${form.isSpecial ? this.names.get(form.need) ?? "Vật phẩm" : "Mảnh Vỡ"} ({#FF0000|${have}/${form.count}})`;
    const end = soul.ends.get(form.id);
    const [name, call] = isWorn ? ["Hủy bỏ", "cancelPRSShow"] as const : isOwn ? ["Hóa thân", "replacePRSShow"] as const : ["Kích hoạt", form.isSpecial ? "activePRSShowSpe" : "activePRSShow"] as const;
    const place = hint(at(make("div"), left, 93, 135, 180), () => this.tipOf(`{#FF00FF|${form.name}}`, form.gains, isWorn ? state : isOwn ? DONE : NOT_DONE, end ? game.leftWords(end - Date.now()) : ""));
    place.ariaLabel = form.name;
    const words = line("", [left - 15, 245, 165, 18], { align: "center" });
    words.replaceChildren(...coloured(state));
    const width = name === "Hủy bỏ" ? 50 : 64;
    return [at(make("div", "form-figure", figure.view), left + FIGURE.left, FIGURE.top, FIGURE.width, FIGURE.height), words, place, press(name, [FORM_BUTTON[index]!, 276, width, 23], "plain", () => this.session.sendOnly(call, this.me, form.id))];
  }
  private chipSlot(stacks: Stacks, place: number, move: () => void): HTMLElement {
    const own = stacks.get(place);
    const chip = own && this.data!.chips.find(({ id }) => id === own.chip);
    if (!own || !chip) return slot(undefined);
    const button = slot({ name: chip.name, picture: pictureOf(chip.picture), quality: "orange", count: own.count }, move);
    button.ariaLabel = chip.name;
    return hint(button, () => make("p", "", ...coloured(`${chip.name}\n{#00FF00|Thu thập 10 có thể kích hoạt hình dạng Chân Hồn tương ứng}`)));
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
    const offers = data.chips.slice(turned.offers * OFFERS, (turned.offers + 1) * OFFERS).map((chip, index) => at(make("div", "well", at(this.chipSlot(new Map([[1, { chip: chip.id, count: 1 }]]), 1, () => undefined), 10, 13, 34, 34), line(chip.name, [52, 9, 146, 20]), line(`K.Tinh T.Dụ: ${chip.cost}`, [53, 34, 110, 20]),
      press("Đổi", [164, 32, 28, 23], "plain", () => this.session.sendOnly("exchangePRSChip", this.me, chip.id))), 49, OFFER_TOP[index]!, 199, 60));
    const swap = (call: string) => (): void => { if (soul.exchange.size < game.EXCHANGE_PLACES) return this.tell("Cần đặt 3 Mảnh Vỡ khác nhau để đổi."); this.session.sendOnly(call, this.me); };
    return [at(make("div", "well"), 19, 67, 260, 388), line(`Kết Tinh Thần Dụ có：${numberOf(this.session.self, "realSoulCrystal")}`, [54, 77, 146, 20]), link("Cách nhận", [198, 77, 78, 22], () => showBox(this.ui, "", data.crystalHelp)), rule(54, 103, 190), ...offers, at(turners.offers.view, 75, 427),
      at(make("div", "well"), 286, 67, 335, 388), at(make("div", "well"), 297, 75, 315, 180), line("Đổi Mảnh Vỡ", [424, 85, 90, 23], { color: "#ffff00", size: 14 }), rule(389, 107, 130), line("3 mảnh khác nhau có đổi 1 mảnh mới ngẫu nhiên", [325, 118, 260, 18], { align: "center", size: 10 }),
      ...[386, 439, 490].map((left, index) => at(this.chipSlot(soul.exchange, index + 1, () => this.move(index + 1, game.freePlace(soul.bag, game.BAG_PLACES), TO_BAG)), left, 157, 34, 34)),
      press("Đổi", [382, 214, 28, 23], "plain", swap("swapPRSChip")), press("Đổi Nhanh", [460, 214, 66, 23], "plain", swap("swapPRSChipTimes")),
      at(make("div", "well"), 296, 260, 315, 185), line("Mảnh Vỡ Thần Dụ", [423, 270, 122, 23], { color: "#ffff00", size: 14 }), rule(388, 292, 130),
      ...Array.from({ length: BAG_PAGE }, (_, index) => { const place = turned.bag * BAG_PAGE + index + 1; return at(this.chipSlot(soul.bag, place, () => this.move(place, game.freePlace(soul.exchange, game.EXCHANGE_PLACES), TO_EXCHANGE)), BAG_LEFT[index % BAG_LEFT.length]!, BAG_TOP[Math.floor(index / BAG_LEFT.length)]!, 34, 34); }), at(turners.bag.view, 379, 407)];
  }
}
