/** "Ma Tâm" in the places of the original (MonsterHeartPanel): the vessels with their holes, fusing and melting, and the list of combinations. */
import "./heartPanel.css";
import * as game from "../game/hearts.ts";
import type { Heart, HeartData, Hearts, Held } from "../game/hearts.ts";
import { heartJoint, heartSign, type Way } from "../game/grounds.ts";
import { numberOf } from "../game/hero.ts";
import { learnRates } from "../game/liveRates.ts";
import type { Session } from "../game/session.ts";
import { askBox, askChoice, attempt, showBox } from "./ask.ts";
import { autoPress, isRising, type Rising } from "./autoRise.ts";
import { heartData, itemRow, number, type ItemRow } from "./data.ts";
import { make } from "./dom.ts";
import { box, line, press, rule, stepper, tabsAt, turner } from "./exact.ts";
import { slot, type Item, type Quality } from "./frame.ts";
import { ground } from "./ground.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const NAME = "Ma Tâm";
const SIZE = { width: 720, height: 480 };
const PAGES = ["Vật chứa", "Thăng cấp", "Tổ hợp"] as const;
const SHORT = ["Người", "Thú", "TV", "Máy", "Ma", "Long", "BOSS"] as const;
const [ON_ROW, IN_BAG, IN_LIST, HOLE] = [6, 18, 9, 34];
const [YELLOW, BLUE, GREEN, DARK] = ["#f9f900", "#00ffff", "#00f96f", "#0b333c"];
const QUALITIES: readonly Quality[] = ["common", "green", "blue", "purple", "orange", "red"];
/** The seven holes in the window, the first in the middle. */
const PLACES = [[216, 242], [216, 117], [326, 178], [326, 303], [216, 362], [106, 303], [106, 178]] as const;
/** The joints 1 to 12 between the holes: direction and place. */
const JOINTS: readonly (readonly [Way, number, number, number, number])[] = [[1, 122.5, 129, 105, 69], [2, 237, 126, 102, 74], [0, 225.5, 142, 17, 113], [2, 125.5, 186, 102, 74], [1, 235.5, 192, 105, 69], [0, 114.5, 203, 17, 113], [0, 334, 203, 17, 113], [1, 125.5, 263, 102, 69], [2, 238.5, 258, 102, 74], [0, 225.5, 263, 17, 113], [2, 125.5, 317, 102, 74], [1, 235.5, 322, 105, 69]];
/** The columns of the list of combinations, left and width: name, hearts, stat, most. The picture below has their heads and nine rows. */
const COLUMNS = [[84, 104], [192, 224], [418, 124], [548, 90]] as const;
const ROWS = [169, 196, 224, 252, 279, 306, 332, 359, 385] as const;
const COMBOS = 5;
const HOLDERS = [[127, 167], [257, 167], [189, 285], [531, 284]] as const;

export class HeartPanel {
  private box: HTMLElement | undefined;
  private data: HeartData | undefined;
  private stone: ItemRow | undefined;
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
  private readonly body = make("div", "heart-body");
  private readonly kinds = tabsAt(tabRow("Loại Ma Tâm", SHORT.map((name) => ({ name })), (kind) => { this.kind = kind; this.bagPage = 0; this.draw(); }), 473, 35, [32, 29, 26, 30, 26, 31, 34]);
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
    session.listen("updateMonsterHeartAfterUp", (_, made) => { if (this.box && !isRising()) this.tell(Number(made) > 0 ? `Dung luyện thành công, nhận ${Number(made)} Ma Tâm.` : "Dung luyện thất bại."); });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    [this.data, this.hearts, this.stone] = await Promise.all([heartData(), game.readHearts(this.session), itemRow(false, game.STONE_ITEM)]);
    if (this.box) return;
    const tabs = tabsAt(tabRow(NAME, PAGES.map((name) => ({ name })), (page) => { this.page = page; this.draw(); }), 18, 35, [60, 110, 60]);
    this.page = 0;
    this.box = originalWindow(NAME, SIZE, () => this.close(), tabs, this.body);
    this.session.selfChanged.add(this.draw);
    this.draw();
    void learnRates(this.session, this.draw);
    showWindow(this.ui, this.box);
  }
  private close(): void {
    this.session.selfChanged.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private drawAll(data: HeartData, hearts: Hearts): void {
    if (this.page === 2) return this.body.replaceChildren(...this.list(data));
    this.body.replaceChildren(ground(this.page === 0 ? "heart" : "heartUp", [9, 59, 704, 404]), ...this.bag(data, hearts), ...(this.page === 0 ? this.vesselPage(data, hearts) : this.fusePage(data, hearts)));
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
    const places = Array.from({ length: IN_BAG }, (_, index) => {
      const held = all[this.bagPage * IN_BAG + index];
      const heart = held && game.heartOf(held.id, data);
      const place = heart ? slot(this.itemOf(heart, held.count), () => this.use(heart, held, data, hearts)) : slot(undefined);
      return at(place, 477 + (index % ON_ROW) * 37, 99 + Math.floor(index / ON_ROW) * 40, HOLE, HOLE);
    });
    return [this.kinds, at(make("div", "well"), 462, 59, 247, 192), rule(504, 88, 170), line("Túi Ma Tâm", [560.5, 63, 90, 20], { color: YELLOW, tag: "h3" }), ...places, at(this.bagTurner.view, 512, 221, 150, 23)];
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
    const lit = new Map(combos.flatMap(({ lines, place }) => lines.map((one) => [one, place] as const)));
    const turn = (step: number): void => { this.vessel = (this.vessel + step + game.VESSELS) % game.VESSELS; this.draw(); };
    return [hint(ground(heartSign(this.vessel, level), [65, 96, 40, 54]), vessel.name), ...vessel.lines.map((one) => { const [way, ...spot] = JOINTS[one - 1]!; return ground(heartJoint(way, lit.get(one) ?? 0), spot); }), ground("heartPlaces", [73.5, 89, 321, 346]),
      ...PLACES.map(([left, top], hole) => at(this.hole(hole, data, hearts), left, top, HOLE, HOLE)),
      turner("left", "Vật chứa trước", [13, 222, 49, 74], () => turn(-1)), turner("right", "Vật chứa sau", [406, 222, 49, 74], () => turn(1)),
      line("Cấp:", [26, 409, 30, 20], { color: YELLOW }), line(`Lv${level}${isTop ? " (Max)" : ""}`, [99, 409, 62, 20], { color: YELLOW }),
      line("Hệ số tăng:", [26, 429, 80, 20], { color: BLUE }), line(`${Math.round(vessel.rate * 100 - 100)}%`, [110, 429, 50, 20], { color: BLUE }),
      ...(isTop ? [] : [line("Ma Năng cần:", [289, 379, 91, 20], { color: BLUE, align: "right" }), line(number.format(vessel.dust), [383, 379, 72, 20], { color: BLUE })]),
      line("Ma Năng có:", [289, 400, 91, 20], { color: BLUE, align: "right" }), line(number.format(this.stock(game.DUST)), [383, 400, 72, 20], { color: BLUE }),
      press("Thăng cấp", [338, 426, 70, 23], "plain", () => this.raise(data, hearts)),
      autoPress([411, 426, 48, 23], isTop, () => ({ session: this.session, tell: this.tell, over: this.body, name: `Vật chứa ${vessel.name}`, rise: { kind: "vessel", target: this.vessel + 1 } })),
      at(make("div", "well"), 462, 254, 250, 205), line("Tổ hợp tăng", [560.5, 264, 92, 20], { color: YELLOW, tag: "h3" }), rule(502, 287, 170),
      ...combos.slice(0, COMBOS).map(({ name, gives }, index) => {
        const words = line(`${name} ${gives}`, [472, 297 + index * 26, 230, 20], { color: BLUE });
        const [first, rest] = [make("span", "", name), ` ${gives}`];
        first.style.color = YELLOW;
        words.replaceChildren(first, rest);
        return words;
      })];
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
    askChoice(this.ui, NAME, `Mở lỗ này bằng ${diamonds} Kim Cương cấp ${level} hoặc ${number.format(gold)} Vàng?`, [["Kim Cương", () => open(false)], ["Vàng", () => (this.stock("gold") < gold ? showBox(this.ui, NAME, "Không đủ vàng", "Có") : open(true))]]);
  }
  private raise(data: HeartData, hearts: Hearts): void {
    const { vessel } = this;
    if (hearts.levels[vessel]! >= game.MOST_LEVEL) return this.tell("Đã max cấp.");
    const { dust, gold } = game.vesselOf(vessel, hearts, data);
    const isShort = this.stock(game.DUST) < dust;
    if (isShort && this.stock("gold") < gold) return this.tell("Không đủ Ma Năng và vàng.");
    askBox(this.ui, NAME, isShort ? `Ma Năng không đủ, xác nhận dùng ${number.format(gold)} Vàng để thăng cấp Vật chứa?` : `Xác nhận dùng ${number.format(dust)} Ma Năng để thăng cấp Vật chứa?`, () => {
      void this.session.unlock(isShort ? ["gold"] : []).then(() => game.raiseVessel(this.session, vessel)).catch(() => undefined);
    });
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
    return [...HOLDERS.map(([left, top]) => ground("heartPlace", [left, top, 100, 100])),
      line("Thành công:", [201, 169, 80, 20], { color: BLUE, align: "center" }), at(Object.assign(this.rate, { className: "heart-number center" }), 216, 183, 50, 20),
      at(place("fuse", from, fuse?.count ?? 0), 158, 195, HOLE, HOLE), at(slot(to && this.itemOf(to)), 287, 195, HOLE, HOLE),
      line("Đặt Ma Tâm", [155, 284, 73, 20]),
      stepper([155, 259, 48.5, 22], "Số Ma Tâm cho một lần dung luyện", this.count, game.MOST, (count) => { this.count = Math.max(1, count); tellRate(); }),
      press("D.Luyện", [209, 234, 54, 23], "plain", () => start(false)), press("Toàn bộ", [275.5, 259, 53, 23], "plain", () => start(true)),
      autoPress([275.5, 234, 53, 23], false, () => this.rising(from, fuse, to)),
      ...(this.stone ? [at(hint(slot({ name: this.stone[0], picture: `/art/icons/${this.stone[1]}`, quality: "common", count: 1 }), `${this.stone[0]}\n${this.stone[2]}`), 219, 313, HOLE, HOLE)] : []),
      line("Dung luyện thất bại không mất Ma Tâm", [151, 384, 217, 20]),
      box(`Dùng Tâm Tinh Thạch (Còn: ${number.format(this.stock(game.STONE))})`, [151, 404, 215, 18], this.withStone, () => { this.withStone = !this.withStone; this.draw(); }, 12, BLUE),
      box(`Không đủ tự động mua (${game.STONE_GOLD} vàng)`, [151, 424, 215, 18], this.withGold, () => { this.withGold = !this.withGold; this.withStone ||= this.withGold; this.draw(); }, 12, BLUE),
      at(place("melt", melted, melt?.count ?? 0), 562, 312, HOLE, HOLE),
      stepper([520, 379, 55, 22], "Số Ma Tâm phân giải", this.melting, Math.max(1, melt?.count ?? 1), (count) => { this.melting = Math.max(1, count); tellGain(); }),
      press("Phân giải", [583, 379, 75, 23], "plain", () => this.melt(melted)),
      line("Phân giải nhận:", [511, 406, 121, 20], { color: YELLOW, align: "right" }), line("Ma Năng", [511, 422, 62, 20], { color: GREEN, align: "right" }), at(Object.assign(this.gain, { className: "heart-number" }), 578, 422, 90, 20)];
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
    if (this.stock(game.STONE) <= 0 && this.stock("gold") < game.STONE_GOLD) return showBox(this.ui, NAME, "Không đủ vàng", "Có");
    askBox(this.ui, NAME, "Không đủ Tâm Tinh Thạch sẽ tự động dùng vàng để mua?", start);
  }
  /** By itself every try uses the stone, so a lost one keeps its hearts. */
  private rising(from: Heart | undefined, held: Held | undefined, to: Heart | undefined): Rising | undefined {
    const { count, session, tell } = this;
    const why = !from || !held ? "Hãy chọn Ma Tâm cần dung luyện." : !to ? "Ma Tâm này đã max cấp." : count < game.FEWEST_FUSED ? `Cần ít nhất ${game.FEWEST_FUSED} Ma Tâm cho một lần dung luyện.` : held.count < count ? "Ma Tâm không đủ." : "";
    if (why || !from || !to) { tell(why); return undefined; }
    return { session, tell, over: this.body, name: `Dung luyện ${to.name}`, rise: { kind: "heart", target: from.id, extra: count }, counted: `Số ${to.name}` };
  }
  private melt(heart: Heart | undefined): void {
    if (!heart) return this.tell("Hãy chọn Ma Tâm cần phân giải.");
    const { melting } = this;
    askBox(this.ui, NAME, `Phân giải ${melting} ${heart.name}, nhận ${number.format(heart.melts * melting)} Ma Năng?`, () => game.meltHeart(this.session, heart.id, melting));
  }

  private list({ combos }: HeartData): readonly HTMLElement[] {
    const all = Object.values(combos);
    const pages = Math.ceil(all.length / IN_LIST);
    this.listPage = Math.max(0, Math.min(pages - 1, this.listPage));
    this.listTurner.show(this.listPage, pages);
    const rows = all.slice(this.listPage * IN_LIST, (this.listPage + 1) * IN_LIST).map(({ name, kinds, prop, most }) => [name, kinds.map((kind) => SHORT[kind - 1]).join("+"), game.statName(prop), game.statWords(prop, most).slice(game.statName(prop).length + 2)]);
    return [ground("heartPairs", [9, 59, 702, 410]), ...rows.flatMap((cells, row) => cells.map((words, cell) => line(words, [COLUMNS[cell]![0], ROWS[row]!, COLUMNS[cell]![1], 18], { color: DARK }))),
      at(this.listTurner.view, 285, 432, 150, 23)];
  }
}
