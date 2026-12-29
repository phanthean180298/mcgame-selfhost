/** "Hồn Khí" as the first page of the original: which shapes the four vessels show on the figure, the set they make, and the list to choose from. */
import { dict, listOf, type Dict } from "../game/battle.ts";
import type { Value } from "../net/channel.ts";
import { LOOK_LEVELS, type Shape, type Vessel } from "../game/deco.ts";
import { numberOf } from "../game/hero.ts";
import { Decoration, decorationLook, type Shown, type WornData } from "../game/worn.ts";
import { askBox, showBox } from "./ask.ts";
import { wornData } from "./data.ts";
import { choices, DULL, drawn, GAIN, go, mixed, YELLOW, type Host, type Page, well } from "./decoParts.ts";
import { POSITIONS, shapeItem } from "./decoThings.ts";
import { make } from "./dom.ts";
import { box, flourish, line, press, rule, spinner, tabsAt, type Spot } from "./exact.ts";
import { Figure, type Extra } from "./figure.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, pager } from "./original.ts";

/** The name, the place of the shape, the box to show it and the choice of its look, for each vessel. */
const SPOTS: readonly { readonly name: Spot; readonly place: readonly [number, number]; readonly shows: Spot; readonly look: Spot }[] = [
  { name: [44, 70, 82, 23], place: [61, 96], shows: [100, 116, 22, 20], look: [55, 132, 66, 20] }, { name: [293, 70, 82, 23], place: [314, 96], shows: [296, 116, 22, 20], look: [296, 131, 66, 20] },
  { name: [44, 186, 82, 23], place: [62, 212], shows: [101, 232, 22, 20], look: [55, 247, 66, 20] }, { name: [296, 186, 82, 23], place: [315, 212], shows: [296, 232, 22, 20], look: [296, 247, 66, 20] },
];
/** Left edges of what each vessel gives to the set, and of its small picture above. */
const [SUIT_LEFT, VESSEL_LEFT] = [[115, 178, 241, 304], [122, 184, 247, 310]] as const;
const [CARDS, CARD_TOP, CARD_STEP, DIRECTIONS] = [4, 113, 63, 8];
/** The original cuts these words to their first letters. */
const TABS = ["Toàn bộ", "H.Quan", "T.Quang", "Ấn Tích", "P.Trận"] as const;
const WHITE = "#d6d6d6";
const SHORT: Readonly<Record<number, string>> = { 1: "HP", 4: "Công", 5: "Công", 11: "Tốc" };
const MAGIC_ATTACK = 5;
/** Corners of the decorations, seen from the feet of the figure. */
const EXTRAS = { ring: [-113, -86], light: [-95, -150], crown: [-43, -130], prints: [-58, -70] } as const;

const shortWords = (kind: number, amount: number): string => `+${amount}${SHORT[kind] ?? ""}`;
/** The magic attack is always as high as the other one, and the original does not name it twice. */
const setWords = (value: Value | undefined): readonly string[] => (Array.isArray(value) ? listOf(value) : Object.values(dict(value ?? null))).map(dict).filter(({ t }) => Number(t) !== MAGIC_ATTACK).map(({ t, propVal }) => shortWords(Number(t), Number(propVal)));

export class ShapesPage implements Page {
  private position = 0;
  private chosen: number | undefined;
  private page = 0;
  private dir = 0;
  private suits = new Map<number, Dict>();
  private worn: WornData | undefined;
  private readonly figure = new Figure(146, 148);

  open(): void { [this.chosen, this.suits] = [undefined, new Map()]; }
  draw(host: Host): readonly HTMLElement[] {
    const { data, calls } = host;
    const vessels = new Map(calls.vessels.map((one) => [one.position, one]));
    const chosen = data.shapes.find(({ id }) => id === this.chosen) ?? data.shapes.find(({ id }) => [...vessels.values()].some(({ shape }) => shape === id)) ?? data.shapes[0]!;
    this.preview(host, [...vessels.values()], this.chosen === undefined ? undefined : chosen);
    const turn = (by: number) => (): void => { this.dir = (this.dir + by + DIRECTIONS) % DIRECTIONS; host.redraw(); };
    return [
      drawn(data.pictures.shapes, [15, 60, 570, 360]), at(this.figure.view, 131, 100), line("Xem trước hình dạng", [135, 89, 140, 20], { align: "center", color: YELLOW }), spinner("left", [153, 234, 22, 19.3], turn(-1)), spinner("right", [233, 234, 22, 19.3], turn(1)),
      ...SPOTS.flatMap((_, index) => this.vessel(host, index + 1, vessels.get(index + 1))), ...this.suit(host, chosen), ...this.list(host, vessels, chosen),
    ];
  }
  private preview(host: Host, vessels: readonly Vessel[], chosen: Shape | undefined): void {
    const { self } = host.session;
    const shown: readonly Shown[] = vessels.map(({ position, shape, look }) => (chosen?.position === position ? { position, show: chosen.id, look } : { position, show: shape, look })).filter(({ show }) => show > 0);
    const code = (position: number, isSecond = false): string | undefined => this.worn && decorationLook(this.worn, shown, position, isSecond);
    const extras = (all: readonly (readonly [string | undefined, Extra["at"]])[]): readonly Extra[] => all.flatMap(([look, spot]) => (look ? [{ look, at: spot }] : []));
    if (!this.worn) wornData().then((data) => { this.worn = data; host.redraw(); }).catch((error: unknown) => console.warn("The decorations could not be read.", error));
    this.figure.show(String(self.resCode ?? ""), numberOf(self, "colorCode"), {
      dir: this.dir, under: extras([[code(Decoration.ring), EXTRAS.ring], [code(Decoration.prints), EXTRAS.prints], [code(Decoration.light, true), EXTRAS.light]]), over: extras([[code(Decoration.light), EXTRAS.light], [code(Decoration.crown), EXTRAS.crown]]),
    });
  }
  private vessel(host: Host, position: number, vessel: Vessel | undefined): readonly HTMLElement[] {
    const { data, calls } = host;
    const spot = SPOTS[position - 1]!;
    const shape = data.shapes.find(({ id }) => id === vessel?.shape);
    const level = data.levels[vessel?.row ?? 0]?.level ?? 0;
    /** Only the looks that the vessel has reached are offered. */
    const looks = LOOK_LEVELS.filter((needed) => level >= needed);
    const look = make("select", "", ...looks.map((_, index) => Object.assign(make("option", "", `Lv${index + 1}`), { value: String(index + 1) })));
    Object.assign(look, { value: String(Math.min(vessel?.look ?? 1, Math.max(1, looks.length))), disabled: host.isBusy, ariaLabel: `Hình dạng ${POSITIONS[position - 1]}` });
    look.addEventListener("change", () => host.act(() => calls.look(Number(look.value), position)));
    const isShown = vessel?.isShown === true;
    const shows = hint(box("", spot.shows, isShown, () => { if (shape) host.act(() => calls.show(position, !isShown)); else host.tell("Chưa trang bị hình dạng ở vị trí này."); }), "Hiện trên nhân vật");
    shows.ariaLabel = `Hiện ${POSITIONS[position - 1]}`;
    return [drawn(data.pictures.names[position - 1]!, spot.name), at(slot(shape && shapeItem(shape), shape && (() => { this.chosen = shape.id; host.redraw(); })), ...spot.place, 34, 34), shows, at(look, ...spot.look)];
  }

  private suit(host: Host, chosen: Shape): readonly HTMLElement[] {
    const { data, calls } = host;
    const [suit] = chosen.suit;
    const about = this.suits.get(suit);
    if (!about) {
      this.suits = new Map([...this.suits, [suit, {}]]);
      calls.suit(chosen.suit).then((value) => { this.suits = new Map([...this.suits, [suit, dict(value)]]); host.redraw(); }).catch((error: unknown) => console.warn("A suit of vessels could not be read.", error));
    }
    const owned = new Set(calls.vessels.flatMap((one) => [...one.owned]));
    const { actName, suitProp, linkProp, actFlag, linkFlag, actLinkSuitFlag, actLinkSuitName } = about ?? {};
    const name = String(actName ?? "");
    const colour = (isOn: Value | undefined, on: string): string => (isOn === true ? on : DULL);
    const linked = linkProp === undefined || linkProp === null || linkProp === "null" ? `{${DULL}|None}`
      : `{${colour(linkFlag, GAIN)}|${setWords(linkProp).join("")}}{${colour(actFlag, YELLOW)}|(${name}}∞{${colour(actLinkSuitFlag, YELLOW)}|${String(actLinkSuitName ?? "")})}`;
    return [
      well([25, 275, 352, 130]), line("Ngoại hình", [25, 276, 352, 18], { align: "center", color: YELLOW }), ...data.pictures.vessels.map((all, index) => drawn(all[0]!, [VESSEL_LEFT[index]!, 291, 35, 35])),
      line(name && `${name}：`, [37, 333, 78, 18], { color: YELLOW }), ...data.shapes.filter((one) => one.suit[0] === suit).map(({ id, position, gives: [first] }) => line(first ? shortWords(...first) : "", [SUIT_LEFT[position - 1]!, 333, 62, 18], { color: owned.has(id) ? GAIN : DULL })),
      line("HQuả Toàn Bộ：", [35, 353, 90, 18], { color: YELLOW }), ...setWords(suitProp).map((words, index) => line(words, [SUIT_LEFT[index]! + 2, 353, 61, 18], { color: colour(actFlag, GAIN) })),
      line("Th.tính l.kết linh hồn：", [37, 375, 134, 18], { color: YELLOW }), mixed(linked, [171, 375, 202, 18]),
    ];
  }

  private list(host: Host, vessels: ReadonlyMap<number, Vessel>, chosen: Shape): readonly HTMLElement[] {
    const { data } = host;
    const all = data.shapes.filter(({ position }) => this.position === 0 || position === this.position).toSorted((one, two) => one.position - two.position || one.id - two.id);
    const has = (shape: Shape): boolean => vessels.get(shape.position)?.owned.has(shape.id) === true;
    const pages = Math.max(1, Math.ceil(all.length / CARDS));
    this.page = Math.min(this.page, pages - 1);
    const turner = pager((by) => { this.page = Math.max(0, this.page + by); host.redraw(); });
    turner.show(this.page, pages);
    return [
      tabsAt(choices("Vị trí", TABS, this.position, (index) => { [this.position, this.page] = [index, 0]; host.redraw(); }), 378, 66, [39, 37, 42, 36.5, 37.5]),
      well([385, 85, 185, 320]), flourish([398, 89, 160, 15]), line(`Danh sách(${all.filter(has).length}/${all.length})`, [385, 87, 185, 18], { align: "center", color: YELLOW }), rule(388, 108, 180),
      ...all.slice(this.page * CARDS, (this.page + 1) * CARDS).map((shape, index) => this.card(host, shape, has(shape), vessels.get(shape.position)?.shape === shape.id, shape === chosen, CARD_TOP + index * CARD_STEP)), at(turner.view, 400, 375, 155, 20),
    ];
  }
  /** Its place, name, state and time stand on lines of their own: in the original they cover one another. */
  private card(host: Host, shape: Shape, isOwned: boolean, isWorn: boolean, isChosen: boolean, top: number): HTMLElement {
    const { calls, ui } = host;
    const buy = (): void => {
      if (shape.gold <= 0) return showBox(ui, "Hồn Khí Vương Tộc", "Hình dạng này không thể dùng vàng kích hoạt, chỉ nhận được thông qua sự kiện");
      askBox(ui, "Hồn Khí Vương Tộc", `Xác nhận mất ${shape.gold} vàng kích hoạt hình dạng này?`, () => host.act(() => calls.activate(shape.id, shape.position)));
    };
    const spot: Spot = [118, 26, 42, 23];
    const button = isOwned ? go(host, isWorn ? "Gỡ ra" : "Trang bị", spot, () => calls.wear(shape.id, shape.position, !isWorn)) : Object.assign(press("Kích hoạt", spot, "plain", buy), { disabled: host.isBusy });
    const place = at(slot(shapeItem(shape), () => undefined), 5, 11, 34, 34);
    place.classList.toggle("gray", !isOwned);
    const card = at(make("div", "field deco-card", place, line(shape.name, [45, 3, 70, 18], { color: isOwned ? YELLOW : DULL }), line(isOwned ? "Đã K.Hoạt" : "Chưa K.Hoạt", [45, 18, 70, 18], { color: isOwned ? "#00ff00" : DULL }),
      line(shape.minutes > 1 ? "Thời hạn" : "Vĩnh viễn", [45, 33, 70, 18], { color: isOwned ? WHITE : DULL }), line(POSITIONS[shape.position - 1]!, [113, 5, 50, 18], { align: "center", color: WHITE }), button), 395, top, 165, 55);
    card.ariaCurrent = String(isChosen);
    card.addEventListener("click", ({ target }) => { if (target instanceof Node && button.contains(target)) return; this.chosen = shape.id; host.redraw(); });
    return card;
  }
}
