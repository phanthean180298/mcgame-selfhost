/** "Luyện pet", the training window of the original: one page for every way to make a pet better. A press on a place shows what may go into it. */
import "./trainPanel.css";
import { numberOf } from "../game/hero.ts";
import { lying, Places } from "../game/items.ts";
import { idOf, inOrder, nameOf, skillPlaces, type Pet } from "../game/pets.ts";
import { isPetBook, whyNotRead } from "../game/petCare.ts";
import * as train from "../game/petTraining.ts";
import { Pill, type PillKind } from "../game/petTraining.ts";
import type { Session } from "../game/session.ts";
import { attempt, countInput, secondPassword } from "./ask.ts";
import { number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button, slot, tabs } from "./frame.ts";
import { hint } from "./hover.ts";
import { see, type Seen } from "./itemView.ts";
import { at, dropWindow, listUnder, originalWindow, showWindow, tick, tipOf } from "./original.ts";
import { petItem, petLine } from "./petPick.ts";
import { petTip } from "./tips.ts";
import { TrainBag } from "./trainBag.ts";
import { GUIDES } from "./trainGuides.ts";

const SIZE = { width: 459, height: 343 };
const ELEMENTS = ["Quang", "Ám", "Phong", "Lôi", "Thủy", "Hỏa"] as const;
export const PAGES = ["Cường Hóa", "Dung Hợp", "Tẩy Luyện", "Phục Sinh", "Tẩy Điểm", "Kỹ Năng", "Ảo Hóa", "Nguyên Tố"] as const;
export type TrainPage = (typeof PAGES)[number];
const READY: Partial<Record<TrainPage, readonly [kind: PillKind, template: number]>> = { "Phục Sinh": [Pill.growth, 1870], "Tẩy Điểm": [Pill.points, 1526] };
const SAME = "Pet phụ phải cùng loại, cùng màu, đang nghỉ và đã gỡ trang bị.";
const [HEAD, SLOT, TOLD, DEED] = [118, 138, 181, 214] as const;
const chance = (odds: number): string => `Xác suất thành công: ${Math.round(odds * 10) / 10}%`;
const hundredths = (value: number): string => String(Math.round(value * 100) / 100);

interface PetPlace { readonly pets: () => readonly Pet[]; readonly none: string }
interface Asked { readonly words: string; readonly inside?: readonly HTMLElement[]; readonly act: () => Promise<unknown> }

export class TrainPanel {
  private box: HTMLElement | undefined;
  private page: TrainPage = "Cường Hóa";
  private readonly bodies = new Map<TrainPage, HTMLElement>(PAGES.map((name) => [name, make("div", "pet-page")]));
  private main = 0;
  /** What lies in the places: pets by place, pills by kind. */
  private used: readonly number[] = [];
  private readonly pills = new Map<PillKind, number>();
  private book = 0;
  private senior = false;
  private stones = 1;
  private kind = 1;
  private element = 0;
  private told = "";
  private isBusy = false;
  private turn = 0;
  private seen: readonly Seen[] = [];
  private books: readonly Seen[] = [];
  private readonly bag: TrainBag;
  private readonly draw = (): void => void this.redraw().catch((error: unknown) => this.tell(wordsOf(error)));

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, openShop: () => void) { this.bag = new TrainBag(tell, openShop, () => this.draw()); }

  get isOpen(): boolean { return this.box !== undefined; }
  show(page: TrainPage, pet: number): void {
    if (this.main !== pet) this.empty();
    this.main = pet;
    this.page = page;
    if (this.box) dropWindow(this.box); else for (const changed of [this.session.petsChanged, this.session.thingsChanged, this.session.aurasChanged]) changed.add(this.draw);
    const heads = tabs(PAGES.map((name) => ({ name, body: this.bodies.get(name)!, shown: () => { if (this.page === name) return; this.page = name; this.used = []; this.told = ""; this.explain(undefined); this.draw(); } })));
    const row = heads.firstElementChild as HTMLElement;
    this.box = originalWindow("Luyện pet", SIZE, () => this.close(), at(row, 24, 38), at(make("div", "well", ...this.bodies.values()), 12, 60, 435, 270));
    this.box.classList.add("train-box");
    this.page = page;
    showWindow(this.ui, this.box);
    this.bag.join(this.box, SIZE);
    (row.children[PAGES.indexOf(page)] as HTMLElement).click();
    this.draw();
  }
  close(): void {
    for (const changed of [this.session.petsChanged, this.session.thingsChanged, this.session.aurasChanged]) changed.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private empty(): void { [this.used, this.told] = [[], ""]; this.pills.clear(); this.book = 0; }
  private get pet(): Pet | undefined { return this.session.pets.get(this.main); }
  private get all(): readonly Pet[] { return inOrder(this.session.pets); }
  /** The list of what fits, right under its place. */
  private list(words: HTMLElement, chosen: HTMLElement): void { if (this.box) listUnder(this.box, words, chosen, () => this.explain(undefined)); }
  private explain(words: HTMLElement | undefined, chosen?: Element | null): void { if (this.box) tipOf(this.box, words, chosen, () => this.explain(undefined)); }

  private async redraw(): Promise<void> {
    const turn = ++this.turn;
    const { things, pets } = this.session;
    const goods = await Promise.all([...lying(things, Places.bag).values(), ...lying(things, Places.pet).values()].filter(({ equipment }) => !equipment).map(see));
    if (turn !== this.turn || !this.box) return;
    this.seen = goods.filter(({ thing }) => train.pillOf(thing.template));
    this.books = goods.filter(({ row }) => isPetBook(row));
    if (!things.has(this.book)) this.book = 0;
    if (!pets.has(this.main)) this.main = 0;
    this.used = this.used.filter((id) => pets.has(id) && id !== this.main);
    for (const [kind, id] of this.pills) if (!things.has(id)) this.pills.delete(kind);
    this.layReady();
    const body = this.bodies.get(this.page)!;
    const { scrollTop } = body.querySelector(".train-guide") ?? { scrollTop: 0 };
    this.bag.clear();
    body.replaceChildren(at(make("div", "train-guide", GUIDES[this.page === "Dung Hợp" && this.senior ? "Dung hợp cao cấp" : this.page]), 10, 8, 414, 100), ...this.inside());
    body.querySelector(".train-guide")!.scrollTop = scrollTop;
    this.bag.draw(this.all.filter((one) => idOf(one) !== this.main && !this.used.includes(idOf(one))), [...this.seen, ...this.books].filter(({ thing }) => thing.id !== this.book && ![...this.pills.values()].includes(thing.id)));
  }
  /** Where only one kind of pill will do, it lies in its place by itself. */
  private layReady(): void {
    const [kind, template] = READY[this.page] ?? [];
    if (!kind || this.pills.has(kind)) return;
    const piles = this.seen.filter(({ thing }) => thing.template === template);
    const pile = piles.find(({ thing }) => thing.bound) ?? piles[0];
    if (pile) this.pills.set(kind, pile.thing.id);
  }
  private inside(): readonly HTMLElement[] {
    switch (this.page) {
      case "Cường Hóa": return this.stars();
      case "Dung Hợp": return this.senior ? this.manyFused() : this.fused();
      case "Tẩy Luyện": return this.aptitudes();
      case "Phục Sinh": return this.growth();
      case "Tẩy Điểm": return this.points();
      case "Kỹ Năng": return this.learning();
      case "Ảo Hóa": return this.illusion();
      case "Nguyên Tố": return this.elements();
    }
  }

  /** A place for a pet with its name above. */
  private petPlace(head: string, x: number, y: number, pet: Pet | undefined, { pets, none }: PetPlace, put: (id: number) => void): readonly HTMLElement[] {
    this.bag.pets.push({ isFull: pet !== undefined, pets, none, put });
    const press = slot(pet && petItem(pet), () => {
      const list = pets();
      this.list(make("div", "choices-of train-pick", make("h3", "", head),
        ...(pet ? [make("div", "row", button("Bỏ chọn", "plain", () => { put(0); this.explain(undefined); this.draw(); }))] : []),
        ...(list.length ? list.map((one) => petLine(one, idOf(one) === (pet && idOf(pet)), () => { put(idOf(one)); this.explain(undefined); this.draw(); })) : [make("p", "soft", none)])), press);
    });
    if (pet) hint(press, () => petTip(pet));
    else press.ariaLabel = `${head}: trống`;
    return [...(head ? [at(make("span", "head", head), x - 23, y - 20, 80)] : []), at(press, x, y)];
  }
  private mainPlace(head: string, x: number, fits: (pet: Pet) => boolean, none: string): readonly HTMLElement[] {
    return this.petPlace(head, x, SLOT, this.pet, { pets: () => this.all.filter(fits), none }, (id) => { this.empty(); this.main = id; });
  }
  /** A place for a pill of one of these kinds. */
  private pillPlace(head: string, x: number, kinds: readonly PillKind[], none: string, fits: (one: Seen) => boolean = () => true): readonly HTMLElement[] {
    const on = this.pill(...kinds);
    const takes = (one: Seen): boolean => kinds.some((kind) => kind === train.pillOf(one.thing.template)?.[0]) && fits(one);
    return this.thingPlace(head, x, on, this.seen, takes, none, (one) => { for (const kind of kinds) this.pills.delete(kind); if (one) this.pills.set(train.pillOf(one.thing.template)![0], one.thing.id); });
  }
  private thingPlace(head: string, x: number, on: Seen | undefined, all: readonly Seen[], takes: (one: Seen) => boolean, none: string, put: (one: Seen | undefined) => void): readonly HTMLElement[] {
    const choose = (one: Seen | undefined) => (): void => { put(one); this.explain(undefined); this.draw(); };
    this.bag.pills.push({ takes, put: (one) => choose(one)() });
    const press = slot(on?.item, () => {
      const list = all.filter(takes);
      this.list(make("div", "choices-of", make("h3", "", head), ...(on ? [make("div", "row", button("Bỏ chọn", "plain", choose(undefined)))] : []), ...list.map((one) => {
        const goods = make("button", "plate thing", Object.assign(make("img"), { src: one.item.picture, alt: "", width: 32, height: 32 }), `${one.item.name} x${one.thing.count}${one.thing.bound ? " (khóa)" : ""}`);
        goods.type = "button";
        goods.addEventListener("click", choose(one));
        return goods;
      }), ...(list.length ? [] : [make("p", "soft", none)])), press);
    });
    if (!on) press.ariaLabel = `${head}: trống`;
    return [at(make("span", "head", head), x - 33, HEAD, 100), at(press, x, SLOT)];
  }
  private pill(...kinds: readonly PillKind[]): Seen | undefined {
    const ids = kinds.map((kind) => this.pills.get(kind));
    return this.seen.find(({ thing }) => ids.includes(thing.id));
  }
  private words(words: string, y: number = TOLD): HTMLElement { return at(make("p", "told", words), 10, y, 414); }
  private deed(words: string, x: number, width: number, reason: string, act: () => Promise<unknown>, asked?: Asked): HTMLElement {
    const press = button(words, "pay", () => {
      if (reason) return this.tell(reason);
      if (asked) return this.ask(asked, press);
      this.run(act);
    });
    press.disabled = this.isBusy;
    return at(press, x, DEED, width, 23);
  }
  private run(act: () => Promise<unknown>): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.told = "";
    this.explain(undefined);
    this.draw();
    void attempt(this.session, this.tell, act(), "Chưa làm được việc này.").finally(() => { this.isBusy = false; this.draw(); });
  }
  /** Asks before something is used up for good. */
  private ask({ words, inside = [], act }: Asked, near: HTMLElement): void {
    const form = make("form", "ask", make("p", "", words), ...inside, make("div", "row", button("Thôi", "plain", () => this.explain(undefined)), Object.assign(button("Đồng ý", "main", () => undefined), { type: "submit" })));
    form.addEventListener("submit", (event) => { event.preventDefault(); this.run(act); });
    this.explain(form, near);
    form.querySelector("input")?.focus();
  }
  private result(words: string): void { this.told = words; this.tell(words); }

  private stars(): readonly HTMLElement[] {
    const { pet } = this;
    const [star, blessing, clear] = [this.pill(Pill.star), this.pill(Pill.blessing), this.pill(Pill.clear)];
    const stars = pet ? train.starsOf(pet) : 0;
    const odds = train.starOdds(stars, train.isClever(this.session.auras));
    const missing = !pet ? "Hãy đặt pet vào trước." : "";
    const add = async (): Promise<void> => {
      const won = await train.addStar(this.session, pet!, star!.thing.id, blessing?.thing.id ?? 0);
      this.result(won ? `Thăng cấp thành công lên ${stars + 1} sao!` : "Cường hóa thất bại!");
    };
    const risky = stars >= train.RISKY_STAR && !blessing;
    return [...this.mainPlace("Pet", 93, () => true, "Bạn chưa có pet."), ...this.pillPlace("Nội Đơn Chúc Phúc", 200, [Pill.blessing], "Trong túi không có Nội Đơn Chúc Phúc."), ...this.pillPlace("Nội đơn", 307, [Pill.star, Pill.clear], "Trong túi không có nội đơn."),
      this.words(!pet ? "" : odds === undefined ? `Số sao hiện tại: ${stars}, đã đạt số sao tối đa!` : `Số sao hiện tại: ${stars}, xác suất thành công: ${odds}%`),
      this.deed("Nâng", 150, 60, missing || (star ? "" : "Hãy đặt nội đơn vào."), add, risky && star && pet ? { words: "Pet từ 8 sao trở lên: nếu không dùng Nội Đơn Chúc Phúc, khi thất bại số sao sẽ về 0. Tiếp tục?", act: add } : undefined),
      this.deed("Xóa sao", 224, 66, missing || (clear ? "" : "Cần đặt Nội Đơn Phụng Hoàng vào ô nội đơn."), async () => { await train.clearStars(this.session, pet!, clear!.thing.id); this.result("Số sao của pet đã về 0."); })];
  }

  private fuseDeed(x: number, used: readonly Pet[], reason: string): HTMLElement {
    const { pet, senior } = this;
    const locked = [pet, ...used].some((one) => one && train.isLocked(one));
    const act = async (): Promise<void> => {
      const won = await train.fuse(this.session, pet!, used.map(idOf), senior);
      this.used = [];
      this.result(won ? "Dung hợp thành công!" : "Dung hợp thất bại!");
    };
    return this.deed("Hợp", x, 60, reason, act, { words: `${used.length} pet phụ sẽ mất, dù thành công hay không.${locked ? " Có pet đã khóa nên pet dung hợp thành công cũng sẽ khóa." : ""} Tiếp tục?`, act });
  }
  private swap(words: string): HTMLElement { return at(tick(words, this.senior, () => { this.senior = !this.senior; this.used = []; this.told = ""; this.explain(undefined); this.draw(); }), 300, DEED + 3); }
  private fused(): readonly HTMLElement[] {
    const { pet } = this;
    const partners = pet ? train.partnersOf(pet, this.all) : [];
    const used = this.used.map((id) => this.session.pets.get(id)).filter((one) => one !== undefined);
    const odds = pet && train.fusionOdds(train.rankOf(pet), numberOf(this.session.self, "pmLevel"));
    const places = [[102, 126], [102, 166], [294, 126], [294, 166]].flatMap(([x, y], index) => this.petPlace("", x!, y!, used[index], { pets: () => (used[index] ? [used[index]] : partners.filter((one) => !this.used.includes(idOf(one)))), none: pet ? SAME : "Hãy đặt pet chính vào trước." },
      (id) => { const others = this.used.filter((one) => one !== (used[index] && idOf(used[index]))); this.used = id ? [...others, id] : others; }));
    const reason = !pet ? "Hãy đặt pet chính vào trước." : odds === undefined ? "Pet cam đã đến giới hạn, không thể dung hợp." : used.length < train.FUSED ? `Cần ${train.FUSED} pet phụ.` : "";
    return [...this.mainPlace("Pet chính", 198, (one) => train.rankOf(one) < train.Rank.orange, "Không có pet nào dung hợp được."), at(make("span", "head", "Pet phụ"), 42, 150, 54), at(make("span", "head", "Pet phụ"), 334, 150, 54), ...places,
      at(make("p", "told", odds === undefined ? (pet ? "Đã đến giới hạn" : "") : chance(odds)), 142, TOLD, 146), this.fuseDeed(187, used, reason), this.swap("Cao cấp")];
  }
  private manyFused(): readonly HTMLElement[] {
    const { pet } = this;
    const rank = pet ? train.rankOf(pet) : 0;
    const most = train.mostSenior(rank);
    const partners = pet && most ? train.partnersOf(pet, this.all) : [];
    const used = this.used.map((id) => this.session.pets.get(id)).filter((one) => one !== undefined);
    const pills = train.seniorPills(rank, used.length);
    const owned = this.seen.filter(({ thing }) => train.pillOf(thing.template)![0] === Pill.spirit).reduce((sum, { thing }) => sum + thing.count, 0);
    const odds = train.seniorOdds(rank, used.length);
    if (pet && most) this.bag.pets.push({ isFull: used.length >= most, pets: () => partners.filter((one) => !this.used.includes(idOf(one))), none: SAME, put: (id) => { this.used = [...this.used, id]; } });
    const list = make("div", "train-many", ...partners.map((one) => petLine(one, this.used.includes(idOf(one)), () => {
      const id = idOf(one);
      if (!this.used.includes(id) && this.used.length >= most) return this.tell(`Tối đa ${most} pet phụ.`);
      this.used = this.used.includes(id) ? this.used.filter((other) => other !== id) : [...this.used, id];
      this.draw();
    })), ...(partners.length ? [] : [make("p", "soft", pet ? SAME : "Hãy đặt pet chính vào trước.")]));
    const reason = !pet ? "Hãy đặt pet chính vào trước." : !most ? "Chỉ pet lam và tím mới dung hợp cao cấp được." : used.length < train.FUSED ? `Ít nhất ${train.FUSED} pet phụ.` : owned < pills ? `Cần ${pills} viên Nội Đơn Tinh Linh, bạn có ${owned}.` : "";
    return [...this.mainPlace("Pet chính", 60, (one) => train.mostSenior(train.rankOf(one)) > 0, "Không có pet lam hoặc tím."),
      at(list, 160, 114, 262, 92), at(make("p", "numbers", `Pet phụ: ${used.length}/${most || "?"}\nNội Đơn Tinh Linh: ${owned}/${pills}`), 14, 178, 142), at(make("p", "told", odds === undefined ? "" : chance(odds)), 10, DEED + 3, 172), this.fuseDeed(187, used, reason), this.swap("Cao cấp")];
  }

  private aptitudes(): readonly HTMLElement[] {
    const { pet } = this;
    const pill = this.pill(Pill.aptitude);
    const all = pet ? train.aptitudesOf(pet) : [];
    const reason = !pet ? "Hãy đặt pet vào trước." : !train.isLocked(pet) ? "Pet tẩy tủy phải là pet khóa." : pill ? "" : "Hãy đặt Tẩy Tủy Đan vào.";
    return [...this.mainPlace("Pet", 60, train.isLocked, "Bạn không có pet nào đã khóa."), ...this.pillPlace("Đơn dược", 340, [Pill.aptitude], "Trong túi không có Tẩy Tủy Đan."),
      at(make("p", "numbers", `Tư chất / tối đa:\n${all.map(({ name, own, most }) => `${name}: ${own} / ${most || "?"}`).join("\n")}`), 150, 112, 134), this.words(this.told, 192),
      this.deed("Tẩy", 187, 60, reason, async () => {
        const [, kind] = train.pillOf(pill!.thing.template)!;
        const { before, after } = await train.washAptitude(this.session, pet!, pill!.thing.id);
        this.result(after > before ? `${all[kind - 1]!.name} tăng từ ${before} lên ${after}.` : `${all[kind - 1]!.name} ra ${after}, không cao hơn nên giữ ${before}.`);
      })];
  }
  private growth(): readonly HTMLElement[] {
    const { pet } = this;
    const pill = this.pill(Pill.growth);
    const fits = (one: Pet): boolean => train.isLocked(one) && train.rankOf(one) >= train.Rank.green;
    const reason = !pet ? "Hãy đặt pet vào trước." : !fits(pet) ? "Chỉ pet đã khóa, từ màu lục trở lên mới phục sinh được." : pill ? "" : "Hãy đặt Phẩm Chất Hồi Đơn vào.";
    return [...this.mainPlace("Pet", 93, fits, "Bạn không có pet khóa nào từ màu lục trở lên."), ...this.pillPlace("P.C.H.Đơn", 307, [Pill.growth], "Trong túi không có Phẩm Chất Hồi Đơn."),
      at(make("p", "told", pet ? `Hệ số phẩm chất: ${hundredths(train.growthOf(pet))}` : ""), 140, SLOT + 8, 154), this.words(this.told),
      this.deed("Phục", 187, 60, reason, async () => {
        const { before, after } = await train.washGrowth(this.session, pet!, pill!.thing.id);
        this.result(after > before ? `Phẩm chất tăng từ ${hundredths(before)} lên ${hundredths(after)}.` : `Phẩm chất ra ${hundredths(after)}, không cao hơn nên giữ ${hundredths(before)}.`);
      })];
  }
  private points(): readonly HTMLElement[] {
    const { pet } = this;
    const pill = this.pill(Pill.points);
    const fits = (one: Pet): boolean => train.isLocked(one) && train.isDivine(one);
    const reason = !pet ? "Hãy đặt pet vào trước." : !fits(pet) ? "Pet tẩy điểm phải là thần thú đã khóa." : pill ? "" : "Hãy đặt Quy Nguyên Đơn (Thần Thú) vào.";
    return [...this.mainPlace("Pet", 93, fits, "Bạn không có thần thú nào đã khóa."), ...this.pillPlace("Q.N.Đơn", 307, [Pill.points], "Trong túi không có Quy Nguyên Đơn (Thần Thú)."),
      at(make("p", "numbers", pet && fits(pet) ? train.pointsOf(pet).map(([name, amount]) => `${name}: ${number.format(amount)}`).join("\n") : ""), 164, 116, 105),
      this.deed("Tẩy", 187, 60, reason, async () => { await train.resetPoints(this.session, pet!, pill!.thing.id); this.result("Tẩy điểm thành công."); })];
  }

  private learning(): readonly HTMLElement[] {
    const { pet } = this;
    const book = this.books.find(({ thing }) => thing.id === this.book);
    const reason = !pet ? "Hãy đặt pet vào trước." : !book ? "Hãy đặt Ma Thú Yếu Quyết vào." : whyNotRead(pet, book.row) ?? (skillPlaces(pet).includes(0) ? "" : "Không còn khung kỹ năng trống!");
    return [...this.mainPlace("Pet", 113, () => true, "Bạn chưa có pet."), ...this.thingPlace("Sách kỹ năng", 287, book, this.books, ({ row }) => isPetBook(row), "Trong túi không có sách kỹ năng pet.", (one) => { this.book = one?.thing.id ?? 0; }), this.words(this.told),
      this.deed("Học", 189, 51, reason, async () => this.result(await this.session.readPetBook(idOf(pet!), book!.thing.id)))];
  }

  private illusion(): readonly HTMLElement[] {
    const { pet } = this;
    const cost = this.session.pets.get(this.used[0] ?? 0);
    const stone = this.pill(Pill.lucky);
    const put = stone && train.stoneFits(stone.thing.template, cost) ? Math.min(this.stones, stone.thing.count) : 0;
    const stones = pet && cost ? train.usefulStones(pet, cost, put) : put;
    const odds = pet && cost && train.illusionOdds(pet, cost, stones);
    const kinds = Object.assign(make("select", "train-kind", ...train.APTITUDES.map(([, name], index) => Object.assign(make("option", "", `Tư chất ${name}`), { value: String(index + 1) }))), { value: String(this.kind), ariaLabel: "Chọn tư chất ảo hóa" });
    kinds.addEventListener("change", () => { this.kind = Number(kinds.value); });
    const many = countInput(Math.max(1, stones), Math.min(5, stone?.thing.count ?? 1));
    many.ariaLabel = "Số đá may mắn";
    many.addEventListener("change", () => { this.stones = Math.max(1, Math.min(Number(many.max), Math.trunc(Number(many.value)) || 1)); this.draw(); });
    many.style.height = "22px";
    const fits = (one: Pet): boolean => train.isLocked(one) && train.rankOf(one) >= train.Rank.purple;
    const own = pet ? train.aptitudesOf(pet) : [];
    const reason = !pet ? "Hãy đặt pet chính vào trước." : !fits(pet) ? "Pet chính phải khóa và từ màu tím trở lên." : !cost ? "Hãy đặt pet phụ vào." : stone && !stones ? "Đá May Mắn Tím chỉ dùng với pet phụ màu tím." : "";
    const word = secondPassword();
    const act = async (): Promise<void> => {
      const made = await train.makeIllusion(this.session, pet!, idOf(cost!), stones ? stone!.thing.id : 0, stones, this.kind, word.value);
      this.used = [];
      if (made === undefined) return this.result("Ảo hóa thất bại!");
      this.offer(pet!, own[this.kind - 1]!, made);
    };
    return [...this.mainPlace("Pet chính", 142, fits, "Bạn không có pet khóa nào từ màu tím trở lên."), ...this.pillPlace("Đá MM", 200, [Pill.lucky], "Trong túi không có Đá May Mắn.", ({ thing }) => train.stoneFits(thing.template, cost)),
      ...this.petPlace("Pet phụ", 258, SLOT, cost, { pets: () => (pet ? train.illusionPets(pet, this.all) : []), none: pet ? "Pet phụ phải từ màu tím trở lên, đang nghỉ và đã gỡ trang bị." : "Hãy đặt pet chính vào trước." }, (id) => { this.used = id ? [id] : []; }),
      at(make("p", "numbers", pet ? `Cơ bản + ảo hóa:\n${own.map(({ name, own: base, more }) => `${name}: ${base} + ${more}`).join("\n")}` : ""), 14, 112, 122),
      ...(stone ? [at(many, 192, 176, 50)] : []), at(make("p", "numbers", cost ? `Tư chất cơ bản:\n${train.aptitudesOf(cost).map(({ name, own: base, feathers }) => `${name}: ${base + feathers}`).join("\n")}` : ""), 306, 112, 118),
      at(make("p", "told", odds === undefined ? "" : chance(odds)), 256, DEED + 4, 170),
      at(kinds, 40, DEED, 120), this.deed("Ảo hóa", 187, 66, reason, act, { words: `Sau khi ảo hóa, pet phụ ${cost ? nameOf(cost) : ""} sẽ mất dù thành công hay không. Xác nhận ảo hóa?`, inside: [word], act })];
  }
  /** A new aptitude counts only once the player takes it. */
  private offer(pet: Pet, { name, own, more }: train.Aptitude, made: number): void {
    this.result("Ảo hóa thành công!");
    /** After the window is drawn anew, or the question would be put away again. */
    setTimeout(() => this.ask({ words: `Tư chất ${name}: ${own} + ${more} đổi thành ${own} + ${made}. Bấm Thôi thì giữ số cũ.`, act: async () => { await train.keepIllusion(this.session, pet); this.result("Đã áp dụng tư chất ảo hóa."); } }, this.box!), 0);
  }
  private elements(): readonly HTMLElement[] {
    const { pet } = this;
    const now = pet ? numberOf(pet, "element") : 0;
    const kinds = Object.assign(make("select", "train-kind", ...["Chọn Nguyên Tố", ...ELEMENTS].map((name, value) => Object.assign(make("option", "", name), { value: String(value) }))), { value: String(this.element), ariaLabel: "Chọn Nguyên Tố cần đổi" });
    kinds.addEventListener("change", () => { this.element = Number(kinds.value); this.draw(); });
    const reason = !pet ? "Hãy đặt pet vào trước." : !this.element ? "Hãy chọn Nguyên Tố cần đổi." : this.element === now ? "Pet đang có Nguyên Tố này rồi." : "";
    return [...this.mainPlace("Đổi Pet", 200, () => true, "Bạn chưa có pet."), at(kinds, 147, 178, 140), at(make("p", "told", pet ? `Nguyên Tố hiện tại: ${ELEMENTS[now - 1] ?? "chưa có"}` : ""), 250, SLOT + 8, 174),
      at(make("p", "told", pet ? `Bạc cần: ${number.format(train.elementCost(numberOf(pet, "level")))}` : ""), 14, SLOT + 8, 170),
      this.deed("Đổi", 187, 60, reason, async () => { await train.changeElement(this.session, pet!, this.element); this.result(`Pet đã đổi sang Nguyên Tố ${ELEMENTS[this.element - 1]}.`); })];
  }
}
