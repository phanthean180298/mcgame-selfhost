/** "Ma Tâm" in the places of the original (MonsterHeartPanel): the vessels with their holes, fusing and melting, and the list of combinations. */
import "./heartPanel.css";
import * as game from "../game/hearts.ts";
import type { Heart, HeartData, Hearts, Held } from "../game/hearts.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, askChoice, attempt } from "./ask.ts";
import { heartData, number } from "./data.ts";
import { make } from "./dom.ts";
import { box, line, press, stepper, tabsAt } from "./exact.ts";
import { slot, type Item, type Quality } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const NAME = "Ma Tâm";
const SIZE = { width: 720, height: 480 };
const PAGES = ["Vật chứa", "Thăng cấp", "Tổ hợp"] as const;
const SHORT = ["Người", "Thú", "TV", "Máy", "Ma", "Long", "BOSS"] as const;
const [ON_ROW, IN_BAG, IN_LIST, HOLE] = [6, 18, 9, 34];
const [YELLOW, BLUE] = ["#f9f900", "#00ffff"];
const QUALITIES: readonly Quality[] = ["common", "green", "blue", "purple", "orange", "orange"];
/** The seven holes in the window, the first in the middle. */
const PLACES = [[216, 242], [216, 117], [326, 178], [326, 303], [216, 362], [106, 303], [106, 178]] as const;
/** The rows of the list of combinations: name, hearts, stat, most. */
const COLUMNS = [["Tên tổ hợp", 40, 140], ["Ma Tâm cần có", 184, 236], ["Thuộc tính", 424, 120], ["Tối đa", 548, 130]] as const;

export class HeartPanel {
  private box: HTMLElement | undefined;
  private data: HeartData | undefined;
  private hearts: Hearts | undefined;
  private page = 0;
  private vessel = 0;
  private kind = 0;
  private bagPage = 0;
  private listPage = 0;
  /** The hearts lying in the places for fusing and for melting; a press on the bag fills the chosen place. */
  private picked: Readonly<Record<"fuse" | "melt", number | undefined>> = { fuse: undefined, melt: undefined };
  private target: "fuse" | "melt" = "fuse";
  private count: number = game.MOST;
  private melting = 1;
  private withStone = false;
  private withGold = false;
  private readonly body = make("div");
  private readonly rate = make("span");
  private readonly gain = make("span");
  private readonly bagTurner = pager((step) => { this.bagPage += step; this.draw(); });
  private readonly listTurner = pager((step) => { this.listPage += step; this.draw(); });
  private readonly draw = (): void => { if (this.box && this.data && this.hearts) this.drawAll(this.data, this.hearts); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    const change = (next: (hearts: Hearts) => Hearts): void => { if (!this.hearts) return; this.hearts = next(this.hearts); this.draw(); };
    session.listen("updateMonsterHeartPanel", (all) => change(() => game.heartsOf(all)));
    session.listen("updateMonsterHeartBagByType", (bag) => change((hearts) => game.withBag(hearts, bag)));
    session.listen("updateMonsterHeartBox", (data) => change((hearts) => game.withData(hearts, data)));
    session.listen("onUpgradeMonsterHeartBox", (levels) => change((hearts) => game.withLevels(hearts, levels)));
    session.listen("updateMonsterHeartAfterUp", (_, made) => { if (this.box) this.tell(Number(made) > 0 ? `Dung luyện thành công, nhận ${Number(made)} Ma Tâm.` : "Dung luyện thất bại."); });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    [this.data, this.hearts] = await Promise.all([heartData(), game.readHearts(this.session)]);
    if (this.box) return;
    const tabs = tabsAt(tabRow(NAME, PAGES.map((name) => ({ name })), (page) => { this.page = page; this.draw(); }), 18, 35, [80, 80, 70]);
    this.page = 0;
    this.box = originalWindow(NAME, SIZE, () => this.close(), tabs, this.body);
    this.session.selfChanged.add(this.draw);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    this.session.selfChanged.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private drawAll(data: HeartData, hearts: Hearts): void {
    if (this.page === 2) return this.body.replaceChildren(...this.list(data));
    this.body.replaceChildren(...this.bag(data, hearts), ...(this.page === 0 ? this.vesselPage(data, hearts) : this.fusePage(data, hearts)));
  }
  private stock(key: string): number { return numberOf(this.session.self, key); }
  private itemOf(heart: Heart, count = 1): Item {
    const tip = (): HTMLElement => {
      const name = make("b", "", heart.name);
      name.dataset.quality = QUALITIES[heart.color] ?? "common";
      return make("div", "heart-tip", name, make("p", "", `Lv${heart.color}`), make("p", "", `Loại Ma Tâm: ${game.KINDS[heart.kind - 1]}`), make("p", "", `Thuộc tính tăng: ${game.statWords(heart.prop, heart.amount)}`), make("p", "", heart.words));
    };
    return { name: heart.name, picture: `/art/icons/${heart.picture}`, quality: QUALITIES[heart.color] ?? "common", count, tip };
  }

  private bag(data: HeartData, hearts: Hearts): readonly HTMLElement[] {
    const all = hearts.bag[this.kind]!;
    const pages = Math.max(1, Math.ceil(all.length / IN_BAG));
    this.bagPage = Math.max(0, Math.min(pages - 1, this.bagPage));
    this.bagTurner.show(this.bagPage, pages);
    const tabs = SHORT.map((name, index) => {
      const tab = press(name, [464 + index * 35, 35, 34, 23], "plain", () => { this.kind = index; this.bagPage = 0; this.draw(); }, 11);
      tab.ariaPressed = String(index === this.kind);
      tab.classList.add("heart-kind");
      return hint(tab, game.KINDS[index]!);
    });
    const places = Array.from({ length: IN_BAG }, (_, index) => {
      const held = all[this.bagPage * IN_BAG + index];
      const heart = held && game.heartOf(held.id, data);
      const place = heart ? slot(this.itemOf(heart, held.count), () => this.use(heart, held, data, hearts)) : slot(undefined);
      return at(place, 477 + (index % ON_ROW) * 37, 99 + Math.floor(index / ON_ROW) * 40, HOLE, HOLE);
    });
    return [...tabs, at(make("div", "well thin"), 462, 59, 247, 192), line("Túi Ma Tâm", [540, 65, 90, 20], { color: YELLOW, align: "center", tag: "h3" }), ...places, at(this.bagTurner.view, 512, 221, 150, 23)];
  }
  private use(heart: Heart, { count }: Held, data: HeartData, hearts: Hearts): void {
    if (this.page === 1) {
      this.picked = { ...this.picked, [this.target]: heart.id };
      if (this.target === "melt") this.melting = count;
      return this.draw();
    }
    const hole = game.placeFor(heart, this.vessel, hearts, data);
    if (hole === undefined) return this.tell("Vật chứa này không còn lỗ trống cho loại Ma Tâm này.");
    game.setHeart(this.session, heart, this.vessel, hole);
  }

  private vesselPage(data: HeartData, hearts: Hearts): readonly HTMLElement[] {
    const vessel = game.vesselOf(this.vessel, hearts, data);
    const level = hearts.levels[this.vessel]!;
    const isTop = level >= game.MOST_LEVEL;
    const combos = game.comboWords(this.vessel, hearts, data);
    const lit = new Set(combos.flatMap(({ lines }) => lines));
    const turn = (step: number): void => { this.vessel = (this.vessel + step + game.VESSELS) % game.VESSELS; this.draw(); };
    return [at(make("div", "well thin heart-field"), 9, 59, 450, 400), ...vessel.lines.map((one) => this.joint(one, lit.has(one))),
      line(vessel.name, [134, 68, 200, 24], { color: YELLOW, align: "center", tag: "h3", size: 15 }),
      ...PLACES.map(([left, top], hole) => at(this.hole(hole, data, hearts), left, top, HOLE, HOLE)),
      press("<", [18, 240, 24, 40], "plain", () => turn(-1)), press(">", [426, 240, 24, 40], "plain", () => turn(1)),
      line("Cấp:", [26, 409, 30, 20], { color: YELLOW }), line(`Lv${level}${isTop ? " (Max)" : ""}`, [99, 409, 80, 20], { color: YELLOW }),
      line("Hệ số tăng:", [26, 429, 80, 20], { color: BLUE }), line(`${Math.round(vessel.rate * 100 - 100)}%`, [110, 429, 50, 20], { color: BLUE }),
      ...(isTop ? [] : [line("Ma Năng cần:", [289, 379, 91, 20], { color: BLUE }), line(number.format(vessel.dust), [383, 379, 72, 20], { color: BLUE })]),
      line("Ma Năng có:", [289, 400, 91, 20], { color: BLUE }), line(number.format(this.stock(game.DUST)), [383, 400, 72, 20], { color: BLUE }),
      press("Thăng cấp", [338, 426, 76, 23], "gold", () => this.raise(data, hearts)),
      at(make("div", "well thin"), 462, 254, 247, 205), line("Tổ hợp tăng", [540, 264, 92, 20], { color: YELLOW, align: "center", tag: "h3" }),
      ...(combos.length > 0 ? combos.map(({ name, gives }, index) => line(`${name}: ${gives}`, [472, 292 + index * 26, 228, 20], { color: BLUE })) : [line("Chưa có tổ hợp nào", [472, 297, 228, 20], { align: "center" })])];
  }
  private joint(number: number, isLit: boolean): HTMLElement {
    const [from, to] = game.LINES[number - 1]!.map((hole) => PLACES[hole - 1]!) as [readonly [number, number], readonly [number, number]];
    const [wide, tall] = [to[0] - from[0], to[1] - from[1]];
    const element = at(make("span", `heart-joint${isLit ? " lit" : ""}`), from[0] + HOLE / 2, from[1] + HOLE / 2 - 3, Math.hypot(wide, tall), 6);
    element.style.transform = `rotate(${Math.atan2(tall, wide)}rad)`;
    return element;
  }
  private hole(hole: number, data: HeartData, hearts: Hearts): HTMLElement {
    const held = hearts.holes[this.vessel]![hole];
    const rule = game.holeOf(this.vessel, hole, data);
    const heart = held ? game.heartOf(held, data) : undefined;
    if (heart) return slot(this.itemOf(heart), () => game.takeHeart(this.session, this.vessel, hole));
    if (held === undefined) return hint(slot("locked", () => this.unlock(hole, data)), `Chưa kích hoạt, kích hoạt cần: ${rule.diamonds} Kim Cương cấp ${rule.level} hoặc ${number.format(rule.gold)} Vàng`);
    return hint(slot(undefined), `Loại Ma Tâm có thể khảm: ${rule.kind < 0 ? "Tất cả hệ" : game.KINDS[rule.kind - 1]}`);
  }
  private unlock(hole: number, data: HeartData): void {
    const { diamonds, level, gold } = game.holeOf(this.vessel, hole, data);
    const { vessel } = this;
    const open = (withGold: boolean): void => game.openHole(this.session, vessel, hole, withGold);
    askChoice(this.ui, NAME, `Mở lỗ này bằng ${diamonds} Kim Cương cấp ${level} hoặc ${number.format(gold)} Vàng?`, [["Kim Cương", () => open(false)], ["Vàng", () => (this.stock("gold") < gold ? this.tell("Không đủ vàng.") : open(true))]]);
  }
  private raise(data: HeartData, hearts: Hearts): void {
    const { vessel } = this;
    if (hearts.levels[vessel]! >= game.MOST_LEVEL) return this.tell("Đã max cấp.");
    const { dust, gold } = game.vesselOf(vessel, hearts, data);
    const isShort = this.stock(game.DUST) < dust;
    if (isShort && this.stock("gold") < gold) return this.tell("Không đủ Ma Năng và vàng.");
    askBox(this.ui, NAME, isShort ? `Ma Năng không đủ, xác nhận dùng ${number.format(gold)} Vàng để thăng cấp Vật chứa?` : `Xác nhận dùng ${number.format(dust)} Ma Năng để thăng cấp Vật chứa?`, "Thăng cấp", () => game.raiseVessel(this.session, vessel));
  }

  private fusePage(data: HeartData, hearts: Hearts): readonly HTMLElement[] {
    const inBag = (id: number | undefined): Held | undefined => hearts.bag.flat().find((held) => held.id === id);
    const [fuse, melt] = [inBag(this.picked.fuse), inBag(this.picked.melt)];
    const from = fuse && game.heartOf(fuse.id, data);
    const to = from && from.color < game.MOST_COLOR ? game.heartOf(from.id + 1, data) : undefined;
    const melted = melt && game.heartOf(melt.id, data);
    this.melting = Math.max(1, Math.min(melt?.count ?? 1, this.melting));
    const tellRate = (): void => { this.rate.textContent = `${to ? game.rateOf(from!.color, this.count) : 0}%`; };
    const tellGain = (): void => { this.gain.textContent = `+${number.format((melted?.melts ?? 0) * this.melting)}`; };
    tellRate();
    tellGain();
    const place = (which: "fuse" | "melt", heart: Heart | undefined, count: number): HTMLElement => {
      const one = slot(heart && this.itemOf(heart, count), () => { this.target = which; if (heart) this.picked = { ...this.picked, [which]: undefined }; this.draw(); });
      one.classList.toggle("heart-target", this.target === which);
      return heart ? one : hint(one, "Chọn ô này rồi bấm một Ma Tâm trong túi");
    };
    const start = (all: boolean): void => this.fuse(from, fuse, to, all);
    return [at(make("div", "well thin heart-field"), 9, 59, 450, 400),
      line("Thành công:", [186, 162, 76, 20], { color: BLUE, align: "right" }), at(Object.assign(this.rate, { className: "heart-number" }), 266, 162, 50, 20),
      at(place("fuse", from, fuse?.count ?? 0), 158, 195, HOLE, HOLE), at(make("span", "heart-arrow", "➜"), 224, 198, 30, 28), at(slot(to && this.itemOf(to)), 287, 195, HOLE, HOLE),
      line("Đặt Ma Tâm", [139, 232, 73, 20], { align: "center" }),
      at(stepper([0, 0, 52, 22], "Số Ma Tâm cho một lần dung luyện", this.count, game.MOST, (count) => { this.count = Math.max(1, count); tellRate(); }), 150, 259, 52, 22),
      press("D.Luyện", [209, 259, 58, 23], "gold", () => start(false)), press("Toàn bộ", [275, 259, 58, 23], "gold", () => start(true)),
      line(`Tâm Tinh Thạch: ${number.format(this.stock(game.STONE))}`, [150, 330, 180, 20], { color: BLUE, align: "center" }),
      line(this.withStone ? "Dung luyện thất bại không mất Ma Tâm" : "Dung luyện thất bại sẽ mất Ma Tâm", [110, 380, 250, 20], { align: "center" }),
      box("Dùng Tâm Tinh Thạch", [130, 404, 210, 18], this.withStone, () => { this.withStone = !this.withStone; this.draw(); }),
      box(`Không đủ tự động mua (${game.STONE_GOLD} vàng)`, [130, 426, 230, 18], this.withGold, () => { this.withGold = !this.withGold; this.draw(); }),
      at(make("div", "well thin"), 462, 254, 247, 205), at(place("melt", melted, melt?.count ?? 0), 562, 312, HOLE, HOLE),
      line("Phân giải Ma Tâm", [520, 264, 130, 20], { color: YELLOW, align: "center", tag: "h3" }),
      at(stepper([0, 0, 58, 22], "Số Ma Tâm phân giải", this.melting, Math.max(1, melt?.count ?? 1), (count) => { this.melting = Math.max(1, count); tellGain(); }), 516, 379, 58, 22),
      press("Phân giải", [583, 379, 75, 23], "gold", () => this.melt(melted)),
      line("Phân giải nhận:", [511, 406, 121, 20], { color: YELLOW }), line("Ma Năng", [511, 426, 62, 20], { color: "#00f96f" }), at(Object.assign(this.gain, { className: "heart-number" }), 578, 426, 90, 20)];
  }
  private fuse(from: Heart | undefined, held: Held | undefined, to: Heart | undefined, all: boolean): void {
    const { session, count, withStone, withGold } = this;
    if (!from || !held) return this.tell("Hãy chọn Ma Tâm cần dung luyện.");
    if (!to) return this.tell("Ma Tâm này đã max cấp.");
    if (count < game.FEWEST_FUSED) return this.tell(`Cần ít nhất ${game.FEWEST_FUSED} Ma Tâm cho một lần dung luyện.`);
    if (held.count < count) return this.tell("Ma Tâm không đủ.");
    const start = (): void => game.fuseHeart(session, from.id, count, all, withStone, withGold);
    if (!withStone) return start();
    if (!withGold && this.stock(game.STONE) <= 0) return this.tell("Tâm Tinh Thạch không đủ.");
    if (!withGold) return start();
    if (this.stock(game.STONE) <= 0 && this.stock("gold") < game.STONE_GOLD) return this.tell("Không đủ vàng.");
    askBox(this.ui, NAME, "Không đủ Tâm Tinh Thạch sẽ tự động dùng vàng để mua?", "Đồng ý", start);
  }
  private melt(heart: Heart | undefined): void {
    if (!heart) return this.tell("Hãy chọn Ma Tâm cần phân giải.");
    const { melting } = this;
    askBox(this.ui, NAME, `Phân giải ${melting} ${heart.name}, nhận ${number.format(heart.melts * melting)} Ma Năng?`, "Phân giải", () => game.meltHeart(this.session, heart.id, melting));
  }

  private list({ combos }: HeartData): readonly HTMLElement[] {
    const all = Object.values(combos);
    const pages = Math.ceil(all.length / IN_LIST);
    this.listPage = Math.max(0, Math.min(pages - 1, this.listPage));
    this.listTurner.show(this.listPage, pages);
    const rows = all.slice(this.listPage * IN_LIST, (this.listPage + 1) * IN_LIST).map(({ name, kinds, prop, most }) => [name, kinds.map((kind) => SHORT[kind - 1]).join(" + "), game.statName(prop), game.statWords(prop, most).slice(game.statName(prop).length + 2)]);
    return [at(make("div", "well thin"), 9, 59, 702, 404), ...COLUMNS.map(([name, left, width]) => line(name, [left, 80, width, 22], { color: YELLOW, align: "center", tag: "h3" })),
      ...rows.flatMap((cells, row) => cells.map((words, cell) => line(words, [COLUMNS[cell]![1], 116 + row * 33, COLUMNS[cell]![2], 22], { align: "center", color: cell === 3 ? BLUE : "#ffffff" }))),
      at(this.listTurner.view, 285, 432, 150, 23)];
  }
}
