/** "Tủ Đồ" in the places of the original (DressPanel): what is activated, activating, drawing sets, and turning three sets into another. */
import "./wardrobePanel.css";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { DressKind, givenBy, goldFor, pilesOf, SetType, SWAPS, Wardrobe, type Dress, type Pile, type WardrobeData } from "../game/wardrobe.ts";
import { askBox, attempt } from "./ask.ts";
import { wardrobeData } from "./data.ts";
import { coloured } from "./colouredWords.ts";
import { make } from "./dom.ts";
import { box as tickAt, line, lines, press, tabsAt } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { Figure } from "./figure.ts";
import { slot } from "./frame.ts";
import { see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { SetExchangePanel } from "./setExchangePanel.ts";
import { tabRow } from "./tables.ts";
import { itemOf, pictureOf, SetBag, showWon } from "./wardrobeSets.ts";

const Page = { all: 0, activate: 1, draw: 2, swap: 3 } as const;
const PAGES = ["Tổng Quan", "Kích Hoạt", "Rút Bộ", "Chuyển Bộ"].map((name) => ({ name }));
const SHOWN = 4;
const DIRECTIONS = 8;
const GROUPS = [{ kind: DressKind.clothes, title: "Thời trang", receive: "Nhận thời trang", top: 70 }, { kind: DressKind.flyer, title: "Vật phẩm bay", receive: "Nhận vật phẩm bay", top: 225 }] as const;
/** Kinds of numbers in the tables of the original. */
const GIVES = [[1, "HP"], [4, "Công VL"], [5, "Công MP"], [11, "Tốc"]] as const;
const ON = "#00ff00";
const OFF = "#999999";
const FAILED = "Chưa làm được, hãy thử lại sau.";
const DRAWS = [
  { card: "free", words: "Rút thưởng", left: 35, top: 214, call: "freeExtractRecipe", ask: "" },
  { card: "gold", words: "30 vàng/lần", left: 123, top: 214, call: "goldExtractRecipe", ask: "Xác nhận mất 30 vàng để rút thưởng?" },
  { card: "ten", words: "288 vàng/10 lần", left: 211, top: 214, call: "tenExtractRecipe", ask: "Xác nhận mất 288 vàng để rút thưởng 10 lần?" },
  { card: undefined, words: "300 điểm thời thượng/lần", left: 123, top: 238, call: "ssdExtractRecipe", ask: "Xác nhận tiêu hao 300 điểm thời thượng để rút?" },
  { card: undefined, words: "2880 điểm thời thượng/10 lần", left: 211, top: 238, call: "largessdExtractRecipe", ask: "Xác nhận tiêu hao 2880 điểm thời thượng để rút 10 lần?" },
] as const;

export class WardrobePanel {
  private box: HTMLElement | undefined;
  private data: WardrobeData | undefined;
  private page: number = Page.all;
  private chosen = new Map<number, number>();
  private readonly shown = new Map<number, number>();
  private wanted = 0;
  private buys = false;
  private bagType: number = SetType.piece;
  private swaps: readonly number[] = [];
  private dir = 0;
  private busy = false;
  private readonly seen = new Map<number, Promise<Seen>>();
  private readonly body = make("div");
  private readonly figure = new Figure(140, 165);
  private readonly wardrobe: Wardrobe;
  private readonly exchange: SetExchangePanel;
  private readonly bag = new SetBag(321, 100, () => this.data);
  private readonly swapBag = new SetBag(321, 100, () => this.data, (set) => this.put(set));
  private readonly redraw = (): void => this.draw();
  private tabs: HTMLElement | undefined;

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.wardrobe = new Wardrobe(session);
    this.exchange = new SetExchangePanel(this.wardrobe, session, ui, () => this.data, tell);
  }

  toggle(): void {
    if (this.box) return this.close();
    [this.page, this.swaps, this.dir] = [Page.all, [], 0];
    this.tabs = tabsAt(tabRow("Tủ đồ", PAGES, (page) => { this.page = page; this.draw(); }), 25, 41, [60, 60, 60, 60]);
    this.box = originalWindow("Tủ Đồ", { width: 550, height: 400 }, () => this.close(), at(make("div", "well"), 15, 60, 520, 325), this.tabs, this.body);
    this.box.classList.add("wardrobe");
    this.session.selfChanged.add(this.redraw);
    showWindow(this.ui, this.box);
    void attempt(this.session, this.tell, wardrobeData().then((data) => { this.data = data; this.draw(); return this.wardrobe.open(); }), "Chưa mở được tủ đồ.");
  }
  private close(): void {
    this.exchange.close();
    this.session.selfChanged.delete(this.redraw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private get isWoman(): boolean { return numberOf(this.session.self, "gender") === 1; }
  /** One thing at a time: every press waits for the answer of the one before. */
  private act(done: Promise<unknown>): void {
    this.busy = true;
    this.draw();
    void attempt(this.session, this.tell, done.then(() => undefined), FAILED).finally(() => { this.busy = false; this.draw(); });
  }
  private do(words: string, spot: readonly [number, number, number, number], act: () => void): HTMLButtonElement { return Object.assign(press(words, spot, "plain", act), { disabled: this.busy }); }
  private draw(): void {
    const { data } = this;
    if (!this.box || !data) return;
    const kept = [...this.body.querySelectorAll(".scroll")].map(({ scrollTop }) => scrollTop);
    const parts = this.page === Page.all ? this.all(data) : this.page === Page.activate ? this.activating(data) : this.page === Page.draw ? this.drawing(data) : this.swapping(data);
    this.body.replaceChildren(...parts);
    this.body.querySelectorAll(".scroll").forEach((element, index) => { element.scrollTop = kept[index] ?? 0; });
  }
  private picture(gear: number): HTMLElement {
    const place = make("span", "", slot(undefined));
    if (!this.seen.has(gear)) this.seen.set(gear, see(sampleOf({ equipment: true, template: gear, count: 1, bound: true })));
    this.seen.get(gear)!.then(({ item }) => place.replaceChildren(slot(item))).catch((error: unknown) => console.warn("A dress could not be shown.", error));
    return place;
  }

  private all(data: WardrobeData): readonly HTMLElement[] {
    const { closet } = this.wardrobe;
    const gives = givenBy(data.dresses, closet);
    const of = (kind: number): Dress | undefined => { const id = this.chosen.get(kind); return data.dresses.find((one) => one.id === id); };
    const [clothes, flyer] = [of(DressKind.clothes), of(DressKind.flyer)];
    const [behind, before] = flyer?.looks ?? [];
    this.figure.show(clothes?.looks[this.isWoman ? 1 : 0] || String(this.session.self.resCode ?? ""), clothes ? 0 : numberOf(this.session.self, "colorCode"), { dir: this.dir, ...(behind ? { behind } : {}), ...(before ? { before } : {}) });
    const turn = (words: string, left: number, by: number): HTMLElement => { const element = press(by < 0 ? "↶" : "↷", [left, 241, 26, 20], "plain", () => { this.dir = (this.dir + by + DIRECTIONS) % DIRECTIONS; this.draw(); }); element.ariaLabel = words; return element; };
    return [
      at(make("div", "well"), 25, 70, 150, 200), line("Tổng Quan", [25, 75, 150, 20], { align: "center", color: "#ffff00" }), at(this.figure.view, 30, 82), turn("Xoay trái", 47, -1), turn("Xoay phải", 127, 1),
      at(make("div", "well"), 25, 275, 150, 100), line("Thuộc tính gia tăng", [25, 280, 150, 20], { align: "center", color: "#ffff00" }), lines(GIVES.map(([kind, name]) => `${name} + ${gives.get(kind) ?? 0}`).join("\n"), [35, 300, 130, 72]),
      ...GROUPS.flatMap((group) => this.group(data, group)),
    ];
  }
  private group({ dresses }: WardrobeData, { kind, title, receive, top }: (typeof GROUPS)[number]): readonly HTMLElement[] {
    const { active, shown } = this.wardrobe.closet;
    const all = dresses.filter((one) => one.kind === kind);
    const chosen = all.find(({ id }) => id === this.chosen.get(kind));
    const pages = Math.max(1, Math.ceil(all.length / SHOWN));
    const page = Math.min(this.shown.get(kind) ?? 0, pages - 1);
    const turner = pager((step) => { this.shown.set(kind, Math.min(pages - 1, Math.max(0, page + step))); this.draw(); });
    turner.show(page, pages);
    const cards = all.slice(page * SHOWN, (page + 1) * SHOWN).map((dress, index) => {
      const isActive = active.has(dress.id);
      const card = at(make("button", "dress", at(this.picture(dress.gear), 5, 5, 34, 34), line(dress.name, [43, 4, 114, 18]), line(isActive ? "Đã kích hoạt" : "Chưa kích hoạt", [43, 21, 114, 18], { color: isActive ? ON : OFF })), 190 + (index % 2) * 165, top + 20 + Math.floor(index / 2) * 50, 160, 45);
      Object.assign(card, { type: "button", ariaPressed: String(dress === chosen) });
      card.addEventListener("click", () => { this.chosen.set(kind, dress.id); this.draw(); });
      return card;
    });
    const isShown = chosen !== undefined && shown.has(chosen.id);
    const first = (act: (dress: Dress) => void) => (): void => { if (chosen) act(chosen); else this.tell(`Hãy chọn một món ${title.toLowerCase()} trước.`); };
    const use = first((dress) => {
      if (active.has(dress.id)) return this.act(this.wardrobe.show(dress, this.isWoman, !isShown));
      [this.wanted] = [dress.id];
      this.tabs?.querySelectorAll("button")[Page.activate]?.click();
    });
    const take = first((dress) => (active.has(dress.id) ? this.act(this.wardrobe.receive(dress.id)) : this.tell("Chưa kích hoạt, không thể nhận.")));
    return [at(make("div", "well"), 180, top, 345, 150), line(`${title} (${all.filter(({ id }) => active.has(id)).length}/${all.length})`, [180, top + 2, 345, 18], { align: "center", color: "#ffdf71" }), ...cards, at(turner.view, 192, top + 120, 149, 20),
      this.do(chosen && active.has(chosen.id) ? (isShown ? "Bỏ ảo hóa" : "Ảo hóa") : "Kích hoạt", [350, top + 120, 66, 23], use), this.do(receive, [420, top + 120, 98, 23], take)];
  }

  private activating(data: WardrobeData): readonly HTMLElement[] {
    const { closet } = this.wardrobe;
    const wanted = data.dresses.find(({ id }) => id === this.wanted);
    const tree = GROUPS.map(({ kind, title }) => {
      const group = make("details", "", make("summary", "", title), ...data.dresses.filter((one) => one.kind === kind).map((dress) => {
        const leaf = Object.assign(make("button", "leaf", `${closet.active.has(dress.id) ? "✔ " : ""}${dress.name}`), { type: "button" });
        if (dress === wanted) leaf.ariaCurrent = "true";
        leaf.addEventListener("click", () => { this.wanted = dress.id; this.draw(); });
        return leaf;
      }));
      group.open = this.unfolded.get(kind) ?? wanted?.kind === kind;
      group.addEventListener("toggle", () => this.unfolded.set(kind, group.open));
      return group;
    });
    const set = wanted && data.sets[wanted.set];
    const need = (name: string, path: string, count: number | undefined, left: number): readonly HTMLElement[] => [line(name, [left - 18, 205, 70, 20], { align: "center", size: 11 }), at(slot({ name, picture: pictureOf(path), quality: "common", count: count ?? 0 }), left, 225, 34, 34)];
    return [
      at(make("div", "well"), 25, 70, 235, 305), at(make("div", "scroll clothes-tree", ...tree), 33, 78, 219, 290), at(make("div", "well"), 265, 70, 260, 305),
      line(`Pha Lê Ma Pháp: ${closet.crystals}   Bảo Châu Vĩnh Hằng: ${closet.jewels}`, [270, 80, 250, 20], { align: "center" }), at(wanted ? this.picture(wanted.gear) : slot(undefined), 378, 115, 34, 34), line(wanted?.name ?? "Hãy chọn một món bên trái", [270, 155, 250, 20], { align: "center", color: "#ffdf71" }),
      ...need("PLê MPháp", data.pictures.crystal, wanted?.crystals, 308), ...need("BChâu VHằng", data.pictures.jewel, wanted?.jewels, 378), line("Bộ", [430, 205, 70, 20], { align: "center" }), at(slot(set && itemOf(set, 1)), 448, 225, 34, 34),
      tickAt("Tự mua Pha Lê Ma Pháp, Bảo Châu Vĩnh Hằng", [270, 290, 250, 20], this.buys, () => { this.buys = !this.buys; this.draw(); }), this.do("Kích hoạt", [365, 325, 60, 23], () => this.activate(wanted)),
    ];
  }
  private readonly unfolded = new Map<number, boolean>();
  private activate(wanted: Dress | undefined): void {
    if (!wanted) return;
    const { closet } = this.wardrobe;
    if (closet.active.has(wanted.id)) return this.tell("Bộ này đã kích hoạt.");
    const gold = goldFor(wanted, closet);
    if (!this.buys || gold === 0) return this.act(this.wardrobe.activate(wanted.id, false));
    askBox(this.ui, "Tủ đồ", `Kích hoạt cần ${gold} vàng, xác nhận?`, () => this.act(this.wardrobe.activate(wanted.id, true)));
  }

  private drawing(data: WardrobeData): readonly HTMLElement[] {
    const { closet } = this.wardrobe;
    const cards = DRAWS.flatMap(({ card, words, left, top, call, ask }) => {
      const go = (): void => this.act(this.wardrobe.draw(call).then((won) => this.won(won)));
      const button = this.do(words, [left, top, 84, 23], () => (ask ? askBox(this.ui, "Tủ đồ", ask, go) : go()));
      return card ? [at(Object.assign(make("img", "draw-card"), { src: pictureOf(data.pictures[card]), alt: "" }), left - 3, 80, 90, 134), button] : [button];
    });
    const types = [[SetType.piece, "Mảnh ghép"], [SetType.whole, "Bộ"]] as const;
    const tabs = tabRow("Túi", types.map(([, name]) => ({ name })), (index) => { if (this.bagType !== types[index]![0]) { this.bagType = types[index]![0]; this.draw(); } });
    const isPieces = this.bagType === SetType.piece;
    this.bag.show(pilesOf(data, closet, this.bagType));
    const under = this.do(isPieces ? "Hợp" : "Chuyển bộ", [383, 330, 70, 23], () => (isPieces ? this.act(this.wardrobe.joinAll()) : this.tabs?.querySelectorAll("button")[Page.swap]?.click()));
    tabs.querySelectorAll("button").forEach((tab, index) => { tab.ariaSelected = String(types[index]![0] === this.bagType); });
    return [at(make("div", "well"), 25, 70, 280, 214), ...cards, line(`Số lần: ${closet.freeDraws}`, [35, 190, 84, 20], { align: "center" }), line("30 vàng", [123, 190, 84, 20], { align: "center" }), line("288 vàng", [211, 190, 84, 20], { align: "center" }),
      line(`Điểm thời thượng: ${numberOf(this.session.self, "shishangdian")}`, [35, 262, 260, 20]), at(make("div", "scroll play-words", make("p", "", ...coloured(data.rules[0]))), 25, 292, 280, 83), tabsAt(tabs, 320, 70, [60, 60]), at(make("div", "well"), 310, 90, 215, 266), this.bag.view, under,
      line(`Điểm thưởng: ${closet.score}`, [315, 361, 110, 20]), press("Đổi bộ", [430, 358, 60, 23], "plain", () => this.exchange.toggle())];
  }
  private won(won: readonly Pile[]): void { if (this.data && won.length > 0) showWon(this.ui, this.data, won); }

  private swapping(data: WardrobeData): readonly HTMLElement[] {
    const { closet } = this.wardrobe;
    this.swaps = this.swaps.filter((set, index, all) => all.slice(0, index + 1).filter((one) => one === set).length <= (closet.sets.get(set) ?? 0));
    this.swapBag.show(pilesOf(data, closet, SetType.whole));
    const swap = (all: boolean) => (): void => { if (this.swaps.length < SWAPS) this.tell("Cần đủ 3 bộ để chuyển. Bấm vào bộ bên phải để đặt vào."); else this.act(this.wardrobe.swap(this.swaps, all).then((won) => this.won(won))); };
    return [at(make("div", "well"), 25, 70, 280, 205), line("Chuyển bộ", [25, 125, 280, 20], { align: "center" }),
      ...Array.from({ length: SWAPS }, (_, index) => { const set = data.sets[this.swaps[index] ?? 0]; return at(slot(set && itemOf(set, 1), set && (() => { this.swaps = this.swaps.filter((_one, at) => at !== index); this.draw(); })), 103 + index * 45, 155, 34, 34); }),
      this.do("Chuyển", [101, 215, 60, 23], swap(false)), this.do("Nhanh", [169, 215, 60, 23], swap(true)), at(make("div", "scroll play-words", make("p", "", ...coloured(data.rules[1]))), 25, 280, 280, 95),
      line("Bộ của tôi", [320, 71, 80, 18], { color: "#ffdf71" }), at(make("div", "well"), 310, 90, 215, 285), this.swapBag.view];
  }
  private put(set: number): void {
    const have = this.wardrobe.closet.sets.get(set) ?? 0;
    if (this.swaps.length >= SWAPS) return this.tell("Đã đủ 3 bộ.");
    if (this.swaps.filter((one) => one === set).length >= have) return this.tell("Không còn bộ này trong túi.");
    this.swaps = [...this.swaps, set];
    this.draw();
  }
}
