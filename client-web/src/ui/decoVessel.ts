/** "C.Hóa H.Khí" as the second page of the original: raising the four vessels and setting runes into their round places, with the bag of runes that folds out at the right (RuneBagComb). */
import { isLucky, LUCK, PLACE_LEVELS, RuneBag, runesGive, vesselLight, vesselPicture, type Pile, type Vessel } from "../game/deco.ts";
import { numberOf } from "../game/hero.ts";
import { dragged, takesDrops } from "./carry.ts";
import { choices, drawn, fromBag, fromHole, GAIN, go, hole, Places, YELLOW, type Host, type Page, well } from "./decoParts.ts";
import { POSITIONS, runeItem } from "./decoThings.ts";
import { make } from "./dom.ts";
import { flourish, line, lines, rule, tabsAt } from "./exact.ts";
import { hint } from "./hover.ts";
import { at } from "./original.ts";

const TOPS = [68, 155, 241, 327] as const;
const GIVES = ["HP", "Công VL", "Công MP", "Tốc độ"] as const;
const GIVE_SPOTS = [[126, 104], [226, 104], [126, 130], [226, 130]] as const;
/** The eight places of the ring, seen from the corner of the window. */
const RING = [[422, 108], [497, 149], [506, 229], [497, 295], [422, 338], [351, 295], [338, 229], [351, 149]] as const;
const [HOLE, BAG_HOLE] = [50, 40];
export const BAGS = ["Nhân vật", "Pet"] as const;

export class VesselPage implements Page {
  private position = 1;
  private bag: number = RuneBag.character;
  private readonly bags = [this.places(), this.places()] as const;
  constructor(private readonly folded: { isOpen: boolean; turn(): void }) {}

  private places(): Places { return new Places({ columns: 4, rows: 5, across: 45, down: 45, size: BAG_HOLE, isRound: true }); }
  draw(host: Host): readonly HTMLElement[] {
    const { data, calls } = host;
    const vessel = calls.vessel(this.position);
    const { isOpen } = this.folded;
    const handle = Object.assign(make("button", "fold"), { type: "button", ariaLabel: "Túi phù văn", ariaExpanded: String(isOpen) });
    handle.addEventListener("click", () => { this.folded.turn(); host.redraw(); });
    return [
      drawn(isOpen ? data.pictures.wide : data.pictures.narrow, [15, 60, isOpen ? 776 : 570, 360]), ...POSITIONS.map((name, index) => this.choice(host, name, index + 1)), well([111, 68, 465, 340]),
      ...(vessel ? [...this.raising(host, vessel), ...this.ring(host, vessel)] : []), at(handle, 573, 138, 12, 200), ...(isOpen ? this.side(host, vessel) : []),
    ];
  }
  private choice({ data, calls, redraw }: Host, name: string, position: number): HTMLElement {
    const level = data.levels[calls.vessel(position)?.row ?? 0]?.level ?? 0;
    const element = make("button", "vessel", drawn(vesselPicture(data, position, level), [0, 0, 80, 80]));
    Object.assign(element, { type: "button", ariaPressed: String(position === this.position), ariaLabel: `Hồn Khí·${name} cấp ${level}` });
    element.addEventListener("click", () => { this.position = position; redraw(); });
    return at(element, 24, TOPS[position - 1]!, 80, 80);
  }
  private raising(host: Host, vessel: Vessel): readonly HTMLElement[] {
    const { data, calls, session } = host;
    const now = data.levels[vessel.row];
    if (!now) return [];
    const next = now.next > 0 && now.next !== vessel.row ? data.levels[now.next] : undefined;
    const raise = (words: string, left: number, width: number, done: () => Promise<unknown>): HTMLElement => Object.assign(go(host, words, [left, 341, width, 24], done), { disabled: host.isBusy || !next });
    return [
      well([121, 76, 200, 80]), line(`${POSITIONS[this.position - 1]}(Lv${now.level})`, [121, 79, 200, 20], { align: "center", color: YELLOW, size: 14 }), ...GIVES.map((name, index) => line(`${name}+${now.gives[index]}`, [...GIVE_SPOTS[index]!, 95, 18])),
      well([121, 164, 200, 235]), flourish([141, 168, 160, 15]), line("Cường Hóa Hồn Khí", [121, 166, 200, 18], { align: "center", color: YELLOW }), rule(121, 189, 200), line("Thuộc tính", [126, 192, 95, 18], { align: "center", color: YELLOW }), line("Thuộc tính sau", [224, 192, 97, 18], { align: "center", color: YELLOW }),
      ...GIVES.flatMap((name, index) => [line(`${name}+${now.gives[index]}`, [126, 216 + index * 15, 98, 18]), ...(next ? [line(`${name}+${next.gives[index]}`, [226, 216 + index * 15, 95, 18])] : [])]), ...(next ? [] : [line("Đã MAX", [226, 234, 95, 22], { align: "center", color: YELLOW, size: 15 })]),
      line(`Bí ngân cần：${now.silver}`, [121, 283, 200, 18], { align: "center", color: GAIN }), line(`Ngân phiếu cần：${now.money}`, [121, 298, 200, 18], { align: "center", color: GAIN }), line(`Thành công：${now.rate}%${isLucky(session.auras) ? ` +${LUCK}%` : ""}`, [121, 313, 200, 18], { align: "center", color: GAIN }),
      raise("Cường hóa", 127.5, 68, () => calls.strengthen(this.position)), raise("Cường hóa 10 lần", 211.5, 105, () => calls.strengthenTen(this.position)), rule(121, 368, 200), line(`Bí ngân có：${numberOf(session.self, "decoSilver")}`, [121, 374, 200, 18], { align: "center", color: YELLOW }),
    ];
  }
  private tabs(host: Host, left: number, top: number): HTMLElement { return tabsAt(choices("Phù văn", BAGS, this.bag, (index) => { this.bag = index; host.redraw(); }), left, top, [60, 60]); }
  private ring(host: Host, vessel: Vessel): readonly HTMLElement[] {
    const { data } = host;
    const level = data.levels[vessel.row]?.level ?? 0;
    const light = vesselLight(data, level);
    const given = runesGive(data, vessel, this.bag);
    return [
      this.tabs(host, 333, 78), drawn(data.pictures.ring, [328, 98, 238, 300]), ...(light ? [drawn(light, [328, 98, 238, 300])] : []), well([328, 98, 238, 300]),
      ...RING.map(([left, top], index) => {
        const place = index * 2 + this.bag;
        const item = runeItem(data, vessel.runes[place] ?? 0);
        const isOpen = level >= PLACE_LEVELS[index]!;
        const element = hole(item ?? (isOpen ? undefined : "locked"), [left, top, HOLE], item && (() => this.takeOut(host, vessel, place)));
        if (item) dragged(element, fromHole.of(place));
        else if (isOpen) takesDrops(element, (lifted) => { const from = fromBag.at(lifted); if (from !== undefined) this.set(host, vessel, from, place); });
        return item || isOpen ? element : hint(element, `Cấp độ Hồn Khí đạt cấp ${PLACE_LEVELS[index]} sẽ mở`);
      }),
      line("Phù văn thêm", [397, 164, 100, 18], { align: "center", color: YELLOW }), at(make("div", "scroll deco-given", lines(given.join("\n"), [0, 0, 104, Math.max(100, given.length * 16)])), 395, 182, 106, 112),
    ];
  }
  private side(host: Host, vessel: Vessel | undefined): readonly HTMLElement[] {
    const { data, calls } = host;
    return [
      this.tabs(host, 588, 67), well([582.5, 87, 195, 320]), flourish([600, 91, 160, 16]), line("Túi phù văn", [582.5, 90, 195, 18], { align: "center", color: YELLOW }), rule(589.5, 112, 180), line("Nhấn kéo phù văn để đục lỗ", [582.5, 114, 195, 18], { align: "center", color: GAIN }),
      ...this.bags[this.bag]!.draw(host, 592.5, 136, [603.5, 357, 149, 20], calls.runes.bags[this.bag]!, ({ id, count }) => runeItem(data, id, count), {
        press: (pile) => { if (vessel) this.put(host, vessel, pile); }, isLifted: true, takes: (lifted) => { const place = fromHole.at(lifted); if (vessel && place !== undefined) this.takeOut(host, vessel, place); },
      }), go(host, "Sắp xếp túi", [645, 380, 70, 22], () => calls.arrange(this.bag), "blue"),
    ];
  }
  /** Into the first open and empty place. */
  private put(host: Host, vessel: Vessel, pile: Pile): void {
    const level = host.data.levels[vessel.row]?.level ?? 0;
    const free = PLACE_LEVELS.findIndex((needed, index) => level >= needed && !vessel.runes[index * 2 + this.bag]);
    if (free < 0) return host.tell(level < PLACE_LEVELS[0] ? `Cấp độ Hồn Khí đạt cấp ${PLACE_LEVELS[0]} sẽ mở` : "Không còn ô phù văn trống.");
    this.set(host, vessel, pile.at, free * 2 + this.bag);
  }
  private set(host: Host, vessel: Vessel, from: number, place: number): void {
    if (!host.isBusy) host.act(async () => { await host.calls.setRune(from, place + 1, this.bag, vessel.position); await host.calls.loadRunes(); });
  }
  private takeOut(host: Host, vessel: Vessel, place: number): void {
    if (!host.isBusy) host.act(async () => { await host.calls.takeRune(place + 1, this.bag, vessel.position); await host.calls.loadRunes(); });
  }
}
