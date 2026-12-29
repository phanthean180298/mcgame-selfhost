/** "Tụ Linh Bảo Thạch" in the places of the original (PetStonePanel): five pages at the left, the stones beside them, and the gear of pets in a part that folds away. */
import "./petStonePanel.css";
import { numberOf } from "../game/hero.ts";
import { lying, Places } from "../game/items.ts";
import { gearPlace } from "../game/petCare.ts";
import * as game from "../game/petStones.ts";
import type { Inlaid, Pile, Stone, StoneData, Way } from "../game/petStones.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { number, stoneData } from "./data.ts";
import { make } from "./dom.ts";
import { box, line, lines, press, stepper, tabsAt, type Spot } from "./exact.ts";
import { panel, slot, type Item, type Quality } from "./frame.ts";
import { hint } from "./hover.ts";
import { see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, pager, showWindow, widenWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const NAME = "Tụ Linh Bảo Thạch";
const [NARROW, WIDE, TALL] = [544, 710, 325];
const PAGES = ["Dung Hợp", "Tụ Linh", "Khảm", "Luyện", "Phân Giải"] as const;
const [HOLE, IN_BAG, IN_ROW] = [34, 20, 4];
const [YELLOW, BLUE] = ["#f9f900", "#00ffff"];
const [COLUMNS, ROW, TOP] = [[376, 416, 455, 493], 38, 77] as const;
const GEAR_LEFT = 173;
const QUALITIES: readonly Quality[] = ["common", "green", "blue", "purple", "orange", "red"];
const FOR_ENERGY: readonly (readonly [number, number])[] = [[169, 190], [88, 168], [254, 168], [88, 220], [254, 220]];
const IN_GEAR: readonly (readonly [number, number])[] = [[133, 168], [193, 168], [258, 168], [133, 223], [193, 223], [258, 223]];
const WAYS: readonly (readonly [way: Way, name: string, top: number])[] = [["active", "Kỹ năng thuộc tính", 260], ["passive", "Kỹ năng bị động", 280]];

export class PetStonePanel {
  private box: HTMLElement | undefined;
  private data: StoneData | undefined;
  private bag: readonly Pile[] = [];
  private gear: readonly Seen[] = [];
  private page = 0;
  private isOpen = true;
  private isBusy = false;
  private readonly turned = { stones: 0, gear: 0 };
  /** What lies in the places of the page. A stone is known by its place in the bag. */
  private chosen: readonly (number | undefined)[] = [];
  private worked: Seen | undefined;
  private inlaid: ReadonlyMap<number, Inlaid> = new Map();
  private count = 1;
  private way: Way = "active";
  private readonly told = make("span");
  private readonly body = make("div");
  private readonly turners = { stones: this.turner("stones"), gear: this.turner("gear") };
  private readonly draw = (): void => { if (this.box && this.data) this.drawAll(this.data); };
  private readonly readGear = (): void => {
    const all = [...lying(this.session.things, Places.bag).values(), ...lying(this.session.things, Places.pet).values(), ...lying(this.session.things, Places.petWorn).values()].filter(({ equipment }) => equipment);
    void Promise.all(all.map(see)).then((seen) => { this.gear = seen.filter(({ row }) => gearPlace(row) !== undefined).toSorted((one, two) => one.thing.color - two.thing.color); this.draw(); });
  };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}
  private turner(which: "stones" | "gear"): ReturnType<typeof pager> { return pager((step) => { this.turned[which] += step; this.draw(); }); }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    [this.data, this.bag] = await Promise.all([stoneData(), game.readBag(this.session)]);
    if (this.box) return;
    const tabs = tabsAt(tabRow(NAME, PAGES.map((name) => ({ name })), (page) => this.show(page)), 19, 36, [58, 58, 58, 58, 62]);
    this.box = originalWindow(NAME, { width: this.isOpen ? WIDE : NARROW, height: TALL }, () => this.close(), tabs, this.body);
    this.session.selfChanged.add(this.draw);
    this.session.thingsChanged.add(this.readGear);
    this.show(0);
    this.readGear();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    this.session.selfChanged.delete(this.draw);
    this.session.thingsChanged.delete(this.readGear);
    dropWindow(this.box);
    this.box = undefined;
  }
  /** Another page starts with empty places, as in the original. */
  private show(page: number): void {
    this.page = page;
    this.chosen = [];
    this.count = 1;
    this.worked = undefined;
    this.inlaid = new Map();
    this.draw();
  }

  private drawAll(data: StoneData): void {
    const pages = [this.fusePage, this.energyPage, this.inlayPage, this.skillPage, this.meltPage] as const;
    this.body.replaceChildren(at(make("div", "well thin"), 11, 60, 352, 250), at(make("p", "stone-rules scroll", data.rules[this.page] ?? ""), 18, 65, 338, 66), ...pages[this.page]!.call(this, data),
      line(`Tụ Linh Thạch: ${number.format(numberOf(this.session.self, game.ENERGY))}`, [376, 38, 152, 20], { color: BLUE, align: "center" }), at(make("div", "well thin"), 371, 67, 160, 235),
      ...this.grid(this.bag, "stones", 0, (pile) => this.stoneSlot(pile, data, pile.count, () => this.use(pile, data))),
      press(this.isOpen ? "‹" : "›", [531, 110, 13, 155], "plain", () => { this.isOpen = !this.isOpen; if (this.box) widenWindow(this.box, this.isOpen ? WIDE : NARROW); this.draw(); }),
      ...(this.isOpen ? [line("Trang bị pet", [GEAR_LEFT + 376, 38, 152, 20], { color: YELLOW, align: "center" }), at(make("div", "well thin"), GEAR_LEFT + 371, 67, 160, 235), ...this.grid(this.gear, "gear", GEAR_LEFT, (seen) => slot(seen.item, () => this.choose(seen)))] : []));
  }
  private grid<Kind>(all: readonly Kind[], which: "stones" | "gear", left: number, place: (one: Kind) => HTMLElement): readonly HTMLElement[] {
    const pages = Math.max(1, Math.ceil(all.length / IN_BAG));
    this.turned[which] = Math.max(0, Math.min(pages - 1, this.turned[which]));
    this.turners[which].show(this.turned[which], pages);
    return [...Array.from({ length: IN_BAG }, (_, index) => {
      const one = all[this.turned[which] * IN_BAG + index];
      return at(one ? place(one) : slot(undefined), left + COLUMNS[index % IN_ROW]!, TOP + Math.floor(index / IN_ROW) * ROW, HOLE, HOLE);
    }), at(this.turners[which].view, left + 377, 272, 149, 20)];
  }
  private stoneOf(id: number, data: StoneData): Stone | undefined { return data.stones[id]; }
  private pileAt(index: number): Pile | undefined { return this.bag.find(({ place }) => place === this.chosen[index]); }
  private stoneSlot({ id, skill }: Inlaid, data: StoneData, count: number, done?: () => void): HTMLButtonElement {
    const stone = this.stoneOf(id, data);
    if (!stone) return slot(undefined);
    const quality = QUALITIES[stone.level - 1] ?? "orange";
    const gained = data.skills[skill];
    const next = this.stoneOf(stone.next, data);
    const more = next && stone.level < game.FULL ? ["Thuộc tính sau:", game.propWords(next)] : gained ? [`K.Năng TLinh: ${gained.name}`, gained.words] : [stone.isEnergy ? "Được Luyện" : "Được Tụ Linh"];
    const name = make("b", "", stone.name);
    name.dataset.quality = quality;
    const item: Item = { name: stone.name, picture: `/art/icons/${stone.picture}`, quality, count, tip: () => make("div", "heart-tip", name, make("p", "", game.propWords(stone)), ...more.map((words) => make("p", "", words))) };
    return slot(item, done);
  }
  private chosenSlot(index: number, data: StoneData, help: string, [left, top]: readonly [number, number], count = 1): HTMLElement {
    const pile = this.pileAt(index);
    const empty = (): void => { this.chosen = this.chosen.with(index, undefined); this.draw(); };
    return at(pile ? this.stoneSlot(pile, data, count, empty) : hint(slot(undefined), help), left, top, HOLE, HOLE);
  }

  private use(pile: Pile, data: StoneData): void {
    const stone = this.stoneOf(pile.id, data);
    if (!stone || this.isBusy) return;
    const single = (): void => { this.chosen = [pile.place]; this.draw(); };
    if (this.page === 0) {
      if (stone.isEnergy || stone.level >= game.FULL) return this.tell("Thú thạch cấp 5 hoặc Tụ Linh Thạch không thể dung hợp.");
      this.count = 1;
      return single();
    }
    if (this.page === 1) return this.addForEnergy(pile, stone);
    if (this.page === 2) return this.inlay(pile, stone);
    if (this.page === 3) return stone.isEnergy ? single() : this.tell("Chỉ được đặt Tụ Linh Thạch.");
    this.count = pile.count;
    single();
  }
  private addForEnergy(pile: Pile, stone: Stone): void {
    if (stone.isEnergy) return this.tell("Tụ Linh Thạch không thể Tụ Linh.");
    if (stone.level < game.FULL) return this.tell("Thú thạch cấp 5 mới có thể Tụ Linh.");
    const places = Array.from({ length: game.FOR_ENERGY }, (_, index) => this.chosen[index]);
    if (game.leftOf(pile, places.map((_, index) => this.pileAt(index))) <= 0) return this.tell("Trong túi không có thú thạch này, hãy dùng thú thạch cấp 5 khác.");
    const free = places.findIndex((place) => place === undefined);
    if (free < 0) return this.tell("Đã đặt đủ 5 thú thạch.");
    this.chosen = places.with(free, pile.place);
    this.draw();
  }
  private inlay(pile: Pile, stone: Stone): void {
    const { worked } = this;
    if (!worked) return this.tell("Hãy đặt trang bị pet trước đã.");
    const hole = game.holeFor(stone, this.inlaid);
    if (hole === undefined) return this.tell("Trang bị này không còn lỗ trống, phải gỡ bảo thạch mới có thể khảm vào.");
    this.act(() => game.setStone(this.session, worked.thing.id, hole, pile), () => game.readInlaid(this.session, worked.thing.id));
  }
  private choose(seen: Seen): void {
    if (this.page !== 2) return this.tell("Trang bị pet chỉ dùng ở trang Khảm.");
    void attempt(this.session, this.tell, game.readInlaid(this.session, seen.thing.id).then((inlaid) => { this.worked = seen; this.inlaid = inlaid; this.draw(); }), "Chưa đọc được bảo thạch của trang bị.");
  }
  /** One change at a time; the bag that comes back takes the place of the old one. */
  private act(change: () => Promise<readonly Pile[]>, read?: () => Promise<ReadonlyMap<number, Inlaid>>): void {
    if (this.isBusy) return;
    this.isBusy = true;
    const done = change().then(async (bag) => { this.bag = bag; if (read) this.inlaid = await read(); else this.chosen = []; });
    void attempt(this.session, this.tell, done, "Chưa thực hiện được.").finally(() => { this.isBusy = false; this.draw(); });
  }

  private counted(name: string, spot: Spot, most: number, words: (count: number) => string): HTMLElement {
    this.count = Math.max(1, Math.min(Math.max(1, most), this.count));
    this.told.textContent = words(this.count);
    return at(stepper([0, 0, spot[2], spot[3]], name, this.count, Math.max(1, most), (count) => { this.count = Math.max(1, count); this.told.textContent = words(this.count); }), ...spot);
  }
  private fusePage(data: StoneData): readonly HTMLElement[] {
    const pile = this.pileAt(0);
    const stone = pile && this.stoneOf(pile.id, data);
    const fuse = (): void => (pile ? this.act(() => game.fuse(this.session, pile, this.count)) : this.tell("Đặt thú thạch cần dung hợp."));
    return [line("Dung hợp", [62, 160, 84, 20], { color: YELLOW, align: "center" }), line("Sau khi dung hợp", [193, 160, 120, 20], { color: YELLOW, align: "center" }),
      this.chosenSlot(0, data, "Bấm một thú thạch trong túi", [87, 191], pile?.count), at(stone ? this.stoneSlot({ id: stone.next, skill: 0 }, data, 1) : slot(undefined), 236, 191, HOLE, HOLE),
      line("Hợp", [68, 256, 40, 20], { color: BLUE }), this.counted("Số lần dung hợp", [112, 254, 62, 22], pile?.count ?? 1, (count) => `Ng.phiếu: ${number.format((stone?.silver ?? 0) * count)}`),
      press("Hợp", [182, 254, 40, 23], "main", fuse), at(Object.assign(this.told, { className: "stone-told" }), 230, 255, 126, 20)];
  }
  private energyPage(data: StoneData): readonly HTMLElement[] {
    const give = (): void => {
      const piles = FOR_ENERGY.flatMap((_, index) => this.pileAt(index) ?? []);
      if (piles.length < game.FOR_ENERGY) return this.tell("Cần 5 thú thạch cấp 5.");
      this.act(() => game.giveEnergy(this.session, piles));
    };
    return [line("Đá chính", [156, 162, 60, 20], { color: YELLOW, align: "center" }), line("Đá phụ", [244, 143, 54, 20], { color: YELLOW, align: "center" }), line("Đá phụ", [78, 143, 54, 20], { color: YELLOW, align: "center" }),
      ...FOR_ENERGY.map((spot, index) => this.chosenSlot(index, data, "Bấm thú thạch cấp 5 trong túi", spot)), press("Tụ Linh", [160, 255, 54, 23], "main", give)];
  }
  private inlayPage(data: StoneData): readonly HTMLElement[] {
    const { worked } = this;
    const gear = worked ? slot(worked.item, () => { this.worked = undefined; this.inlaid = new Map(); this.draw(); }) : hint(slot(undefined), "Bấm một trang bị ở bên phải");
    return [line("Trang bị pet", [31, 168, 76, 20], { color: YELLOW, align: "center" }), at(gear, 52, 196, HOLE, HOLE), at(make("span", "stone-star", "★"), 137, 144, 27, 24),
      ...IN_GEAR.map(([left, top], index) => {
        const held = this.inlaid.get(index + 1);
        const take = (): void => { if (worked) this.act(() => game.takeStone(this.session, worked.thing.id, index + 1), () => game.readInlaid(this.session, worked.thing.id)); };
        return at(held ? this.stoneSlot(held, data, 1, take) : hint(slot(undefined), index === 0 ? "Chỉ khảm được Tụ Linh Thạch" : "Bấm một thú thạch trong túi để khảm"), left, top, HOLE, HOLE);
      }), line("Bấm bảo thạch đã khảm để gỡ xuống", [60, 276, 240, 20], { align: "center" })];
  }
  private skillPage(data: StoneData): readonly HTMLElement[] {
    const pile = this.pileAt(0);
    const stone = pile && this.stoneOf(pile.id, data);
    const skill = pile && data.skills[pile.skill];
    return [press("Hướng dẫn", [18, 136, 66, 20], "plain", () => this.showGuide(data)), line("Bảo Thạch Tụ Linh", [60, 160, 110, 20], { color: YELLOW, align: "center" }), line("Đặc Tính Bảo Thạch", [206, 140, 150, 20], { color: YELLOW, align: "center" }),
      this.chosenSlot(0, data, "Bấm một Tụ Linh Thạch trong túi", [96, 186]), line("Tụ Linh Thạch cần:", [40, 230, 110, 20], { color: BLUE }), line(number.format(game.COSTS[this.way]), [152, 230, 44, 20], { color: BLUE }),
      ...WAYS.map(([way, name, top]) => box(name, [30, top, 128, 18], this.way === way, () => { this.way = way; this.draw(); })), press("Luyện", [160, 268, 44, 23], "main", () => this.drawSkill(pile, data)),
      ...(stone ? [lines(`Tăng: ${game.propWords(stone)}\n${skill ? `Kỹ năng thạch: ${skill.name}\nHiệu ứng: ${skill.words}` : "Chưa có kỹ năng"}`, [212, 162, 144, 142], BLUE)] : [])];
  }
  private drawSkill(pile: Pile | undefined, data: StoneData): void {
    if (!pile) return this.tell("Đặt bảo thạch.");
    const { way } = this;
    if (numberOf(this.session.self, game.ENERGY) < game.COSTS[way]) return this.tell("Không đủ Tụ Linh Thạch.");
    const now = data.skills[pile.skill];
    const start = (): void => {
      if (this.isBusy) return;
      this.isBusy = true;
      const done = game.drawSkill(this.session, pile, way).then(({ bag, place }) => { this.bag = bag; this.chosen = [place]; });
      void attempt(this.session, this.tell, done, "Chưa luyện được.").finally(() => { this.isBusy = false; this.draw(); });
    };
    if (!now || now.isActive === (way === "active")) return start();
    askBox(this.ui, NAME, now.isActive ? "Đã luyện kỹ năng pet chủ động, xác nhận đổi?" : "Đã tinh luyện kỹ năng bảo thạch bị động, xác nhận đổi?", "Đổi", start);
  }
  private meltPage(data: StoneData): readonly HTMLElement[] {
    const pile = this.pileAt(0);
    const stone = pile && this.stoneOf(pile.id, data);
    const melt = (): void => {
      if (!pile || !stone) return this.tell("Đặt bảo thạch.");
      const { count } = this;
      askBox(this.ui, NAME, `Phân giải ${count} ${stone.name}, nhận ${number.format(stone.melts * count)} Tụ Linh Thạch?`, "Phân giải", () => this.act(() => game.melt(this.session, pile, count)));
    };
    return [line("Phân giải TLThạch", [122, 149, 130, 20], { color: YELLOW, align: "center" }), this.chosenSlot(0, data, "Bấm một bảo thạch trong túi", [170, 175], pile?.count),
      at(Object.assign(this.told, { className: "stone-told center" }), 100, 217, 174, 20), this.counted("Số bảo thạch phân giải", [119, 254, 70, 22], pile?.count ?? 1, (count) => `TLThạch nhận: ${number.format((stone?.melts ?? 0) * count)}`),
      press("Giải", [201, 254, 44, 23], "main", melt)];
  }
  private showGuide({ guide }: StoneData): void {
    const guideBox = panel("Hướng dẫn", () => guideBox.remove(), make("p", "crystal-rules", guide));
    this.ui.append(guideBox);
  }
}
