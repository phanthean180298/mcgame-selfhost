/** "Hồn Khí": which shapes the four vessels show on the figure, and buying new ones. */
import { dict, listOf, type Dict } from "../game/battle.ts";
import type { Value } from "../net/channel.ts";
import { LOOK_LEVELS, type Shape, type Vessel } from "../game/deco.ts";
import { numberOf } from "../game/hero.ts";
import { Decoration, decorationLook, type Shown, type WornData } from "../game/worn.ts";
import { askBox } from "./ask.ts";
import { wornData } from "./data.ts";
import { choices, DULL, drawn, GAIN, go, GOLDEN, pictureOf, type Host, type Page } from "./decoParts.ts";
import { make } from "./dom.ts";
import { box, line, press, tabsAt, type Spot } from "./exact.ts";
import { Figure, type Extra } from "./figure.ts";
import { slot, type Item } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, pager } from "./original.ts";

export const POSITIONS = ["Hoàng Quan", "Thánh Quang", "Ấn Tích", "Pháp Trận"] as const;
/** The name, the place of the shape, the box to show it and the choice of its look, for each vessel. */
const SPOTS: readonly { readonly name: Spot; readonly place: readonly [number, number]; readonly shows: Spot; readonly look: Spot }[] = [
  { name: [44, 70, 82, 23], place: [61, 96], shows: [100, 100, 26, 20], look: [50, 134, 58, 20] }, { name: [293, 70, 82, 23], place: [314, 96], shows: [286, 100, 26, 20], look: [302, 134, 58, 20] },
  { name: [44, 186, 82, 23], place: [62, 212], shows: [101, 216, 26, 20], look: [50, 250, 58, 20] }, { name: [296, 186, 82, 23], place: [315, 212], shows: [287, 216, 26, 20], look: [302, 250, 58, 20] },
];
const SUIT_LEFT = [115, 178, 241, 304] as const;
const [ROWS, ROW_STEP, DIRECTIONS] = [4, 63, 8];
const DAY = 24 * 60;
const SHORT: Readonly<Record<number, string>> = { 1: "HP", 4: "Công", 5: "Công", 11: "Tốc" };
const MAGIC_ATTACK = 5;
/** Corners of the decorations, seen from the feet of the figure. */
const EXTRAS = { ring: [-113, -86], light: [-95, -150], crown: [-43, -130], prints: [-58, -70] } as const;

const shortWords = (all: readonly Dict[]): string => all.filter(({ t }) => Number(t) !== MAGIC_ATTACK).map(({ t, propVal }) => `+${Number(propVal)}${SHORT[Number(t)] ?? ""}`).join(" ");
const rows = (value: Value | undefined): readonly Dict[] => (Array.isArray(value) ? listOf(value) : Object.values(dict(value ?? null))).map(dict);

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
    const turn = (words: string, sign: string, left: number, by: number): HTMLElement => Object.assign(press(sign, [left, 234, 22, 20], "plain", () => { this.dir = (this.dir + by + DIRECTIONS) % DIRECTIONS; host.redraw(); }), { ariaLabel: words });
    return [
      drawn(data.pictures.shapes, [15, 60, 570, 360]), line("Xem trước hình dạng", [129, 85, 150, 20], { align: "center", color: GOLDEN }), at(this.figure.view, 131, 100), turn("Xoay trái", "↶", 153, -1), turn("Xoay phải", "↷", 233, 1),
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
  private item({ name, words, picture, gives, position }: Shape): Item {
    return { name, picture: pictureOf(picture), quality: "purple", count: 1, tip: () => make("div", "", make("b", "", name), make("p", "", words), make("p", "", `Vị trí trang bị: Hồn Khí·${POSITIONS[position - 1]}`), make("p", "", `Thuộc tính ngoài: ${gives.map(([kind, amount]) => `${SHORT[kind] ?? ""}+${amount}`).join(", ")}`)) };
  }
  private vessel(host: Host, position: number, vessel: Vessel | undefined): readonly HTMLElement[] {
    const { data, calls } = host;
    const spot = SPOTS[position - 1]!;
    const shape = data.shapes.find(({ id }) => id === vessel?.shape);
    const place = at(slot(shape && this.item(shape), shape && (() => { this.chosen = shape.id; host.redraw(); })), ...spot.place, 34, 34);
    const level = data.levels[vessel?.row ?? 0]?.level ?? 0;
    const look = make("select", "deco-look", ...LOOK_LEVELS.map((_, index) => Object.assign(make("option", "", `Lv${index + 1}`), { value: String(index + 1) })));
    Object.assign(look, { value: String(vessel?.look ?? 1), disabled: host.isBusy, ariaLabel: `Hình dạng ${POSITIONS[position - 1]}` });
    look.addEventListener("change", () => {
      const wanted = Number(look.value);
      if (level < LOOK_LEVELS[wanted - 1]!) { host.redraw(); return host.tell(`Cấp độ Hồn Khí đạt cấp ${LOOK_LEVELS[wanted - 1]} có thể sử dụng hình dạng Lv${wanted}`); }
      host.act(() => calls.look(wanted, position));
    });
    const isShown = vessel?.isShown === true;
    const shows = hint(box("", spot.shows, isShown, () => { if (shape) host.act(() => calls.show(position, !isShown)); else host.tell("Chưa trang bị hình dạng ở vị trí này."); }), "Hiện trên nhân vật");
    shows.ariaLabel = `Hiện ${POSITIONS[position - 1]}`;
    return [drawn(data.pictures.names[position - 1]!, spot.name), place, shows, at(look, ...spot.look)];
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
    const members = data.shapes.filter((one) => one.suit[0] === suit);
    const { actName, suitProp, linkProp, actFlag, linkFlag, actLinkSuitName } = about ?? {};
    const linked = linkProp === undefined || linkProp === null || linkProp === "null" ? "Không có" : `${shortWords(rows(linkProp))} (${String(actName ?? "")} ∞ ${String(actLinkSuitName ?? "")})`;
    return [
      line("Ngoại hình", [25, 274, 352, 18], { align: "center", color: GOLDEN }), line(`${String(actName ?? "")}: `, [30, 333, 85, 18]),
      ...members.flatMap((shape) => [
        at(slot(this.item(shape), () => { this.chosen = shape.id; host.redraw(); }), SUIT_LEFT[shape.position - 1]! + 7, 292, 34, 34),
        line(shape.gives.filter(([kind]) => kind !== MAGIC_ATTACK).map(([kind, amount]) => `+${amount}${SHORT[kind] ?? ""}`).join(" "), [SUIT_LEFT[shape.position - 1]! - 6, 333, 62, 18], { align: "center", color: owned.has(shape.id) ? GAIN : DULL }),
      ]),
      line("HQuả Toàn Bộ: ", [30, 353, 90, 18]), line(shortWords(rows(suitProp)), [120, 353, 250, 18], { color: actFlag === true ? GAIN : DULL }),
      line("Th.tính l.kết linh hồn: ", [30, 375, 130, 18], { size: 11 }), line(linked, [160, 375, 212, 18], { color: linkFlag === true ? GAIN : DULL }),
    ];
  }

  private list(host: Host, vessels: ReadonlyMap<number, Vessel>, chosen: Shape): readonly HTMLElement[] {
    const { data } = host;
    const all = data.shapes.filter(({ position }) => this.position === 0 || position === this.position);
    const has = (shape: Shape): boolean => vessels.get(shape.position)?.owned.has(shape.id) === true;
    const pages = Math.max(1, Math.ceil(all.length / ROWS));
    this.page = Math.min(this.page, pages - 1);
    const turner = pager((by) => { this.page = Math.max(0, this.page + by); host.redraw(); });
    turner.show(this.page, pages);
    const cards = all.slice(this.page * ROWS, (this.page + 1) * ROWS).map((shape, index) => this.card(host, shape, has(shape), vessels.get(shape.position)?.shape === shape.id, shape === chosen, 113 + index * ROW_STEP));
    return [
      tabsAt(choices("Vị trí", ["Toàn bộ", ...POSITIONS], this.position, (index) => { [this.position, this.page] = [index, 0]; host.redraw(); }), 383, 66, [36, 40, 42, 36, 38]),
      line(`Danh sách (${all.filter(has).length}/${all.length})`, [385, 89, 185, 18], { align: "center", color: GOLDEN }), ...cards, at(turner.view, 403, 373, 149, 20),
    ];
  }
  private card(host: Host, shape: Shape, isOwned: boolean, isWorn: boolean, isChosen: boolean, top: number): HTMLElement {
    const { calls } = host;
    const buy = (): void => {
      if (shape.gold <= 0) return host.tell("Hình dạng này không thể dùng vàng kích hoạt, chỉ nhận được thông qua sự kiện");
      askBox(host.ui, "Hồn Khí Vương Tộc", `Xác nhận mất ${shape.gold} vàng kích hoạt hình dạng này?`, "Đồng ý", () => host.act(() => calls.activate(shape.id, shape.position)));
    };
    const button = isOwned ? go(host, isWorn ? "Gỡ ra" : "Trang bị", [113, 27, 48, 22], () => calls.wear(shape.id, shape.position, !isWorn)) : Object.assign(press("Kích hoạt", [113, 27, 48, 22], "main", buy, 11), { disabled: host.isBusy });
    const place = at(slot(this.item(shape), () => { this.chosen = shape.id; host.redraw(); }), 5, 10, 34, 34);
    place.ariaPressed = String(isChosen);
    const card = at(make("div", isChosen ? "deco-card chosen" : "deco-card", place, line(shape.name, [43, 3, 118, 18]), line(isOwned ? "Đã K.Hoạt" : "Chưa K.Hoạt", [43, 19, 70, 17], { size: 11, color: isOwned ? "#00ff00" : DULL }),
      line(shape.minutes > 1 ? `${Math.round(shape.minutes / DAY)} ngày` : "Vĩnh viễn", [43, 34, 70, 17], { size: 11 }), button), 395, top, 165, 55);
    return card;
  }
}
