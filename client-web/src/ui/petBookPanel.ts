/** "Sách Tiến Hóa" in the places of the original (PetHandbook): the list of kinds and pets at the left, and on the paper the overview, a whole kind or one pet. */
import "./petBookPanel.css";
import { dict, type Dict } from "../game/battle.ts";
import { numberOf } from "../game/hero.ts";
import * as game from "../game/petBook.ts";
import type { BookData, BookEntry } from "../game/petBook.ts";
import { LEAST_LEVEL } from "../game/petEvolution.ts";
import { idOf } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, showBox } from "./ask.ts";
import { chapterRows, type Chapter } from "./chapters.ts";
import { petBookData, skillRow } from "./data.ts";
import { deedBar } from "./deedCard.ts";
import { make } from "./dom.ts";
import { line, lines, link, press, stepper, type Spot } from "./exact.ts";
import { Figure, FOOT } from "./figure.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import unknown from "./original/petunknown.webp";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { elementWords, kindWords, markOf } from "./petSigns.ts";
import { FAST, Scroll, SLOW } from "./scroll.ts";
import { skillTip } from "./tips.ts";

const TITLE = "Sách Tiến Hóa";
const [TREE_WIDE, TREE_HIGH, ROW, SCROLLBAR] = [147, 444, 22, 16];
/** Room for the largest pets in their own size. What reaches over the page is cut, as in the original. */
const [FIGURE_WIDE, FIGURE_HIGH] = [500, 700];
const PAGE: Spot = [263, 90, 389, 360];
/** Where the feet of a pet stand. Two large ones stand elsewhere. */
const [FEET_X, FEET_Y] = [353, 223];
const FEET: Readonly<Record<number, number>> = { 27: 247, 72: 173 };
const [STATS_LEFT, STATS_TOP] = [[293, 413, 533], 270];
const [FACES_LEFT, FACE_STEP, FACES_IN_ROW] = [313, 60, 5];
const FACE_TOPS = [[140, 190], [220, 280]] as const;
const GIVEN_AT = [[283, 370], [473, 370], [283, 400], [473, 400]] as const;
const ONLY_FOR_FIGHTS = "Thuộc tính gia tăng (chỉ dành cho Pet trong chiến đấu)";
const [HIDDEN_VALUE, HIDDEN_WORDS] = ["???", "??????"];

export class PetBookPanel {
  private box: HTMLElement | undefined;
  private data: BookData | undefined;
  private kind = 0;
  private entry = 0;
  private isOpen = false;
  private amount = 1;
  private isBusy = false;
  private seen = "";
  private readonly tree = make("div", "scroll chapters");
  private readonly body = make("div");
  private readonly scroll = new Scroll(this.body);
  private readonly figure = new Figure(FIGURE_WIDE, FIGURE_HIGH, 1);
  /** Life and mana change all the time, so only what stands here counts. */
  private readonly drawSelf = (): void => {
    const { npPnt, pmLevel, activePetObject } = this.session.self;
    const now = JSON.stringify([npPnt, pmLevel, activePetObject]);
    if (now === this.seen) return;
    this.seen = now;
    this.draw();
  };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly evolve: (pet: number) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, petBookData().then((data) => { this.data = data; this.open(data); }), "Chưa tải được Sách Tiến Hóa.");
  }
  private open(data: BookData): void {
    if (this.box) return;
    [this.kind, this.entry, this.isOpen, this.amount] = [0, 0, false, 1];
    const paper = at(Object.assign(make("img"), { src: `/art/icons/${data.paper}`, alt: "" }), 180, 40, 555, 443);
    this.box = originalWindow(TITLE, { width: 756, height: 510 }, () => this.close(), at(make("div", "well"), 10, 40, 160, 450), at(this.tree, 16, 46, 151, TREE_HIGH), paper, ...this.scroll.parts, at(this.body, 0, 0));
    this.box.classList.add("pet-book");
    this.session.selfChanged.add(this.drawSelf);
    this.draw();
    showWindow(this.ui, this.box);
    this.scroll.unroll(SLOW);
  }
  private close(): void {
    this.session.selfChanged.delete(this.drawSelf);
    dropWindow(this.box);
    this.box = undefined;
  }
  private get filled(): Dict { return dict(this.session.self.activePetObject); }
  private go(kind: number, entry: number, isOpen: boolean): void { [this.kind, this.entry, this.isOpen, this.amount] = [kind, entry, isOpen, 1]; this.draw(); this.scroll.unroll(FAST); }

  private draw(): void {
    const { box, data } = this;
    if (!box || !data) return;
    this.drawTree(data);
    const entry = data.entries.find(({ id }) => id === this.entry);
    this.body.replaceChildren(...(entry ? this.aboutPet(entry) : this.kind ? this.aboutKind(data) : this.overview(data)));
  }
  /** A press on an open kind closes it, as the tree of the original does. */
  private drawTree(data: BookData): void {
    const all: readonly Chapter[] = [{ name: "Tổng quan", isOn: this.kind === 0, press: () => this.go(0, 0, false) }, ...game.BOOK_KINDS.flatMap((name, index): readonly Chapter[] => {
      const kind = index + 1;
      const isOpen = this.isOpen && kind === this.kind;
      const pets = isOpen ? game.inKind(data, kind).map((entry): Chapter => ({ name: entry.name, isOn: entry.id === this.entry, isUnder: true, press: () => this.go(kind, entry.id, true) })) : [];
      return [{ name, isOn: kind === this.kind && !this.entry, isOpen, press: () => this.go(kind, 0, !isOpen) }, ...pets];
    })];
    const { scrollTop } = this.tree;
    this.tree.replaceChildren(...chapterRows(all.length * ROW > TREE_HIGH ? TREE_WIDE - SCROLLBAR : TREE_WIDE, all));
    this.tree.scrollTop = scrollTop;
  }
  private guide(guide: string): HTMLElement { return link("Cách Chơi", [562, 428, 80, 17], () => showBox(this.ui, "Cách Chơi", guide)); }

  private overview(data: BookData): readonly HTMLElement[] {
    const { filled } = this;
    const bars = game.BOOK_KINDS.flatMap((name, index) => {
      const [left, top] = this.barAt(index);
      return [line(name, [left, top, 60, 20]), deedBar(...game.progressOf(filled, game.inKind(data, index + 1)), [left + 60, top, 100, 13])];
    });
    const stats = game.totalsOf(filled, data).map(([stat, value], index) => line(`${game.statOf(stat)} : ${value}`, [STATS_LEFT[index % 3]!, STATS_TOP + 30 * Math.floor(index / 3), 120, 23], { size: 14 }));
    return [
      line("Tổng Quan", [273, 100, 74, 23], { size: 14 }), line("Tổng tiến độ", [273, 130, 60, 20]), deedBar(...game.progressOf(filled, data.entries), [333, 130, 240, 13]), ...bars,
      line(ONLY_FOR_FIGHTS, [273, 255, 380, 23], { size: 14 }), ...stats,
      ...(game.mayEvolve(filled, data) ? [press("Tiến Hóa", [423, 425, 70, 20], "plain", () => this.toEvolution(0))] : []), this.guide(data.guide),
    ];
  }
  /** Four kinds stand at the left, four at the right, and the divine pets below both. */
  private barAt(index: number): readonly [left: number, top: number] {
    const [column, row] = index < 8 ? [Math.floor(index / 4), index % 4] : [index - 8, 4];
    return [273 + 190 * column, 150 + 20 * row];
  }

  private aboutKind(data: BookData): readonly HTMLElement[] {
    const { filled, kind } = this;
    const all = game.inKind(data, kind);
    const open = all.filter((entry) => game.isActive(filled, entry));
    const isWhole = open.length === all.length;
    const words = game.kindWords(kind);
    const faces = all.flatMap((entry, index) => {
      const [left, [top, below]] = [FACES_LEFT + FACE_STEP * (index % FACES_IN_ROW), FACE_TOPS[Math.floor(index / FACES_IN_ROW)]!];
      const isOpen = game.isActive(filled, entry);
      const face = Object.assign(make("img"), { src: isOpen ? `/art/icons/${entry.icon}` : unknown, alt: entry.name, title: entry.name });
      return [at(face, left, top, 50, 50), this.mark(isOpen, [left, below, 50, 20])];
    });
    const given = open.flatMap((entry) => (entry.gives ? [`${entry.name} kích hoạt ${game.givesWords(entry.gives)}`] : [])).slice(0, GIVEN_AT.length);
    return [
      at(Object.assign(make("img"), { src: `/art/icons/${data.stamps[isWhole ? 1 : 0]}`, alt: isWhole ? "Đã kích hoạt" : "Chưa kích hoạt" }), 255, 80), line(words, [298, 100, 354, 20], { align: "center" }), ...faces,
      line(ONLY_FOR_FIGHTS, [273, 310, 380, 23], { size: 14 }), ...(isWhole ? [line(words, [283, 340, 369, 20])] : []),
      ...given.map((told, index) => lines(told, [...GIVEN_AT[index]!, 180, 30])), this.guide(data.guide),
    ];
  }
  private mark(isOpen: boolean, spot: Spot): HTMLElement {
    const sign = line(isOpen ? "√" : "X", spot, { align: "center" });
    sign.classList.add(isOpen ? "book-yes" : "book-no");
    sign.ariaLabel = isOpen ? "Đã kích hoạt" : "Chưa kích hoạt";
    return sign;
  }

  /** What a pet is stays hidden until its entry is open. */
  private aboutPet(entry: BookEntry): readonly HTMLElement[] {
    const isOpen = game.isActive(this.filled, entry);
    const about = make("div", "scroll book-about", `Mô tả:${isOpen ? entry.about : HIDDEN_WORDS}`);
    about.tabIndex = 0;
    const evolve = press("Tiến Hóa", [318, 235, 70, 20], "plain", () => this.toEvolution(entry.pet));
    evolve.disabled = !isOpen;
    const { talents, hidden } = entry;
    const told = (value: number): string => (isOpen ? String(value) : HIDDEN_VALUE);
    const numbers = game.TALENTS.flatMap((name, index) => {
      const top = 355 + 19 * index;
      const [least, most] = game.talentRange(talents[index]!);
      return [line(name, [273, top, 70, 20]), line(`Min: ${told(least)}`, [353, top, 90, 20]), line(`Max: ${told(most)}`, [458, top, 90, 20]), line(`${game.HIDDEN[index]!} : ${told(hidden[index]!)}`, [548, top, 104, 20])];
    });
    return [...(isOpen ? this.looks(entry) : []), ...(entry.evolves ? [evolve] : []), at(about, 277, 275, 160, 55), ...this.filling(entry, isOpen), ...this.places(entry, isOpen), ...numbers];
  }
  private looks({ id, look, colour, sign, rank, element, level }: BookEntry): readonly HTMLElement[] {
    this.figure.show(look, colour, { dir: 1 });
    return [
      at(make("div", "book-stage", at(this.figure.view, FEET_X - PAGE[0] - FIGURE_WIDE / 2, (FEET[id] ?? FEET_Y) - PAGE[1] - FIGURE_HIGH * FOOT)), ...PAGE), at(markOf("petclass", sign, kindWords(rank, sign)), 275, 101, 16, 16), at(markOf("element", element, elementWords(element)), 292, 101, 16, 16),
      line(`Cấp độ mang theo: ${level}`, [319, 100, 125, 20], { align: "right" }),
    ];
  }
  private filling(entry: BookEntry, isOpen: boolean): readonly HTMLElement[] {
    const { self } = this.session;
    const gives = entry.gives && line(`Pet ${game.givesWords(entry.gives)}`, [458, 135, 180, 20]);
    if (!isOpen) gives?.classList.add("book-no");
    const fill = press("Nạp NLTN", [513, 240, 63, 20], "plain", () => this.askEnergy(entry));
    const buy = press("Kích Hoạt", [583, 240, 61, 20], "plain", () => this.askGold(entry));
    for (const button of [fill, buy]) button.disabled = this.isBusy;
    return [
      line("Tổng Quan", [458, 115, 110, 23], { size: 14 }), this.mark(isOpen, [573, 115, 16, 20]), ...(gives ? [gives] : []), deedBar(game.filledOf(this.filled, entry), entry.need, [458, 165, 180, 13]),
      line("NLượng TNhiên:", [458, 190, 110, 20]), line(String(numberOf(self, "npPnt")), [573, 190, 79, 20]),
      line("Nhập số lượng", [458, 215, 92, 20]), stepper([553, 215, 70, 22], "Nhập số lượng", this.amount, entry.need, (value) => { this.amount = value; }), fill, ...(numberOf(self, "pmLevel") > 0 ? [buy] : []),
    ];
  }
  private places({ catching, map, skills }: BookEntry, isOpen: boolean): readonly HTMLElement[] {
    const told = (name: string, value: string, none: string, top: number): readonly HTMLElement[] => {
      const wide = name.length * 6.5;
      const words = line(isOpen ? value || none : HIDDEN_VALUE, [458 + wide, top, 190 - wide, 20]);
      if (isOpen) words.classList.add(value ? "book-yes" : "book-no");
      return [line(name, [458, top, wide, 20]), words];
    };
    const slots = skills.map((id, index) => {
      const place = at(make("i", "slot"), 483 + 38 * index, 320, 34, 34);
      if (isOpen && id > 0) void this.fillSkill(place, id);
      return place;
    });
    return [...told("Độ khó bắt:", catching ? String(catching) : "", "Không thể bắt", 260), ...told("Bản đồ:", map, "Không", 280), line("Kỹ năng thiên phú", [458, 300, 170, 20]), ...slots];
  }
  private async fillSkill(place: HTMLElement, id: number): Promise<void> {
    const row = await skillRow(id).catch((error: unknown) => { console.warn("A skill of the pet book could not be read.", error); return undefined; });
    const [name, icon] = row ?? [`Chiêu ${id}`, ""];
    const own = at(slot({ name, picture: icon ? `/art/icons/${icon}` : "", quality: "common", count: 1 }), 0, 0, 34, 34);
    place.replaceWith(hint(at(own, parseFloat(place.style.left), 320, 34, 34), () => skillTip(id, true)));
  }

  /** The pet of this kind that the player has is chosen there. */
  private toEvolution(kind: number): void {
    if (numberOf(this.session.self, "level") < LEAST_LEVEL) return this.tell("Cấp độ không đủ, cần cấp 120 mới có thể tiến hóa pet");
    this.evolve([...this.session.pets.values()].map((pet) => [idOf(pet), numberOf(pet, "tid")] as const).find(([, own]) => kind > 0 && own === kind)?.[0] ?? 0);
  }
  private askEnergy(entry: BookEntry): void {
    if (game.isActive(this.filled, entry)) return this.tell("Đã kích hoạt");
    const num = Math.max(1, this.amount);
    askBox(this.ui, TITLE, `Xác nhận Sử dụng ${num} Năng Lượng Tự Nhiên?`, () => this.run(() => game.fillEntry(this.session, entry, num)));
  }
  private askGold(entry: BookEntry): void {
    if (numberOf(this.session.self, "pmLevel") <= 0) return this.tell("Chức năng dành cho VIP");
    if (game.isActive(this.filled, entry)) return this.tell("Đã kích hoạt");
    const gold = game.goldFor(this.filled, entry);
    askBox(this.ui, TITLE, `Xác nhận tiêu phí ${gold} vàng kích hoạt nhanh?`, () => this.run(() => game.buyEntry(this.session, entry, gold)));
  }
  /** One at a time, so nothing is paid twice. */
  private run(deed: () => Promise<void>): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.draw();
    void attempt(this.session, this.tell, deed().then(() => { this.amount = 1; }), "Chưa kích hoạt được pet này.").finally(() => { this.isBusy = false; this.draw(); });
  }
}
