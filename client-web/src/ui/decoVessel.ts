/** "C.Hóa H.Khí": raising the four vessels and setting runes into their places, with the bag of runes that folds out at the right. */
import { isLucky, LUCK, PLACE_LEVELS, RuneBag, runesGive, vesselLight, vesselPicture, type Pile, type Vessel } from "../game/deco.ts";
import { numberOf } from "../game/hero.ts";
import { choices, drawn, GAIN, go, GOLDEN, Places, runeItem, type Host, type Page, well } from "./decoParts.ts";
import { POSITIONS } from "./decoShapes.ts";
import { make } from "./dom.ts";
import { line, lines, press, tabsAt } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { at } from "./original.ts";

const TOPS = [68, 155, 241, 327] as const;
const GIVES = ["HP", "Công VL", "Công MP", "Tốc độ"] as const;
/** The eight places of the ring, seen from the corner of the window. */
const RING = [[422, 108], [497, 149], [506, 229], [497, 295], [422, 338], [351, 295], [338, 229], [351, 149]] as const;
const BAGS = ["Nhân vật", "Pet"] as const;
const TITLE = "Hồn Khí Vương Tộc";

export class VesselPage implements Page {
  private position = 1;
  private bag: number = RuneBag.character;
  private readonly bags = [new Places(4, 5, 44), new Places(4, 5, 44)] as const;
  constructor(private readonly folded: { isOpen: boolean; turn(): void }) {}

  draw(host: Host): readonly HTMLElement[] {
    const { data, calls } = host;
    const vessel = calls.vessel(this.position);
    const wide = this.folded.isOpen;
    return [
      drawn(wide ? data.pictures.wide : data.pictures.narrow, [15, 60, wide ? 770 : 570, 360]),
      ...POSITIONS.map((name, index) => this.choice(host, name, index + 1)), line(`Hồn Khí·${POSITIONS[this.position - 1]}`, [111, 78, 220, 20], { align: "center", color: GOLDEN }),
      ...(vessel ? [...this.raising(host, vessel), ...this.ring(host, vessel)] : []),
      Object.assign(press(wide ? "◀" : "▶", [571, 138, 14, 200], "plain", () => { this.folded.turn(); host.redraw(); }), { ariaLabel: wide ? "Đóng túi phù văn" : "Mở túi phù văn" }), ...(wide ? this.side(host, vessel) : []),
    ];
  }
  private choice({ data, calls, redraw }: Host, name: string, position: number): HTMLElement {
    const level = data.levels[calls.vessel(position)?.row ?? 0]?.level ?? 0;
    const light = vesselLight(data, level);
    const element = make("button", "vessel", ...(light ? [drawn(light, [0, 0, 80, 80])] : []), drawn(vesselPicture(data, position, level), [0, 0, 80, 80]), line(`Lv ${level}`, [0, 62, 80, 18], { align: "center", size: 11 }));
    Object.assign(element, { type: "button", ariaPressed: String(position === this.position), ariaLabel: `Hồn Khí·${name} cấp ${level}` });
    element.addEventListener("click", () => { this.position = position; redraw(); });
    return at(element, 24, TOPS[position - 1]!, 80, 80);
  }
  private raising(host: Host, vessel: Vessel): readonly HTMLElement[] {
    const { data, calls, session } = host;
    const now = data.levels[vessel.row];
    const next = now && now.next > 0 && now.next !== vessel.row ? data.levels[now.next] : undefined;
    if (!now) return [];
    const spots = [[126, 104], [226, 104], [126, 130], [226, 130]] as const;
    return [
      ...GIVES.map((name, index) => line(`${name}+${now.gives[index]}`, [spots[index]![0], spots[index]![1], 100, 18], { color: GAIN })), line("Cường Hóa Hồn Khí", [121, 167, 200, 20], { align: "center", color: GOLDEN }),
      line(`Thuộc tính Lv ${now.level}`, [126, 194, 98, 18]), ...(next ? [line(`Thuộc tính sau Lv ${next.level}`, [222, 194, 100, 18])] : []),
      ...GIVES.flatMap((name, index) => [line(`${name}+${now.gives[index]}`, [126, 216 + index * 15, 98, 18]), ...(next ? [line(`${name}+${next.gives[index]}`, [226, 216 + index * 15, 95, 18], { color: GAIN })] : [])]),
      ...(next ? [line(`Bí ngân cần: ${now.silver}`, [121, 281, 200, 18], { align: "center" }), line(`Ngân phiếu cần: ${now.money}`, [121, 296, 200, 18], { align: "center" }), line(`Thành công: ${now.rate}%${isLucky(session.auras) ? ` +${LUCK}%` : ""}`, [121, 311, 200, 18], { align: "center" }),
        go(host, "Cường hóa", [127, 341, 80, 24], () => calls.strengthen(this.position)), go(host, "Cường hóa 10 lần", [212, 341, 107, 24], () => calls.strengthenTen(this.position))] : [line("Đã MAX", [226, 236, 95, 20], { color: GOLDEN })]),
      line(`Bí ngân có: ${numberOf(session.self, "decoSilver")}`, [121, 374, 200, 18], { align: "center" }),
    ];
  }
  private ring(host: Host, vessel: Vessel): readonly HTMLElement[] {
    const { data, calls } = host;
    const level = data.levels[vessel.row]?.level ?? 0;
    const given = runesGive(data, vessel, this.bag);
    return [
      drawn(data.pictures.ring, [328, 98, 238, 300]), tabsAt(choices("Phù văn", BAGS, this.bag, (index) => { this.bag = index; host.redraw(); }), 333, 78, [55, 55]),
      ...RING.map(([left, top], index) => {
        const place = index * 2 + this.bag;
        const id = vessel.runes[place] ?? 0;
        const isOpen = level >= PLACE_LEVELS[index]!;
        const item = runeItem(data, id);
        const element = slot(item ?? (isOpen ? undefined : "locked"), item ? () => { if (!host.isBusy) host.act(async () => { await calls.takeRune(place + 1, this.bag, vessel.position); await calls.loadRunes(); }); } : undefined);
        if (!item) hint(element, isOpen ? "Nhấn phù văn trong túi để đặt vào" : `Cấp độ Hồn Khí đạt cấp ${PLACE_LEVELS[index]} sẽ mở`);
        return at(element, left + 8, top + 8, 34, 34);
      }),
      line("Phù văn thêm", [397, 166, 100, 18], { align: "center", color: GOLDEN }), at(make("div", "scroll", lines(given.join("\n") || "Chưa có", [0, 0, 106, Math.max(100, given.length * 16)], GAIN)), 393, 186, 110, 106),
    ];
  }
  private side(host: Host, vessel: Vessel | undefined): readonly HTMLElement[] {
    const { data, calls } = host;
    return [
      well([588, 84, 190, 316]), tabsAt(choices("Túi phù văn", BAGS, this.bag, (index) => { this.bag = index; host.redraw(); }), 594, 64, [55, 55]), line("Túi phù văn", [588, 88, 190, 18], { align: "center", color: GOLDEN }),
      line("Nhấn phù văn để đặt vào Hồn Khí", [588, 107, 190, 18], { align: "center", size: 11 }),
      ...this.bags[this.bag]!.draw(host, 599, 133, [608, 355, 149, 20], calls.runes.bags[this.bag]!, ({ id, count }) => runeItem(data, id, count), (pile) => { if (vessel) this.put(host, vessel, pile); }),
      go(host, "Sắp xếp túi", [645, 376, 76, 20], () => calls.arrange(this.bag)),
    ];
  }
  /** Into the first open and empty place. */
  private put(host: Host, vessel: Vessel, pile: Pile): void {
    if (host.isBusy) return;
    const level = host.data.levels[vessel.row]?.level ?? 0;
    const free = PLACE_LEVELS.findIndex((needed, index) => level >= needed && !vessel.runes[index * 2 + this.bag]);
    if (free < 0) return host.tell(level < PLACE_LEVELS[0] ? `${TITLE}: Hồn Khí đạt cấp ${PLACE_LEVELS[0]} sẽ mở ô phù văn đầu tiên.` : "Không còn ô phù văn trống.");
    host.act(async () => { await host.calls.setRune(pile.at, free * 2 + this.bag + 1, this.bag, vessel.position); await host.calls.loadRunes(); });
  }
}
