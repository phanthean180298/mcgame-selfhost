/** "Mật Bảo" as the fourth page of the original: the book of secret treasures, making them, breaking them up (MysTreBag), and the pieces of runes. */
import type { Pile } from "../game/deco.ts";
import { numberOf } from "../game/hero.ts";
import { BookPage } from "./decoBook.ts";
import { ChipsPage } from "./decoChips.ts";
import { MakingPage } from "./decoMaking.ts";
import { choices, GAIN, heading, Places, toggled, YELLOW, type Host, type Page, well } from "./decoParts.ts";
import { treasureItem } from "./decoThings.ts";
import { make } from "./dom.ts";
import { line, press, rule, tabsAt } from "./exact.ts";
import { at } from "./original.ts";

const Part = { collect: 0, make: 1, breakUp: 2, exchange: 3 } as const;
const PARTS = ["Thu Thập", "Chế Tạo", "Phân Giải", "H.Đổi P.Văn"] as const;
const GREEN = "#00ff00";

/** "Phân Giải": what is chosen in the bag at the left is broken up for silver and pieces of runes. */
class BreakPage implements Page {
  private chosen: ReadonlySet<number> = new Set();
  private readonly bag = new Places({ columns: 6, rows: 5, across: 38, down: 40, size: 34 });
  constructor(private readonly turn: (part: number) => void) {}
  forget(): void { this.chosen = new Set(); }
  draw(host: Host): readonly HTMLElement[] {
    const { data, calls, session } = host;
    const piles = calls.treasures;
    const chosen = piles.filter(({ at: spot }) => this.chosen.has(spot));
    const silver = chosen.reduce((sum, { id, count }) => sum + (data.treasures[id]?.[4] ?? 0) * count, 0);
    const pick = ({ at: spot }: Pile): void => { this.chosen = toggled(this.chosen, spot); host.redraw(); };
    const start = (): void => { if (chosen.length > 0) host.act(async () => { await calls.breakUp(chosen); this.chosen = new Set(); await calls.loadRunes(); }); };
    const pickAll = (): void => { this.chosen = new Set(this.chosen.size === piles.length ? [] : piles.map(({ at: spot }) => spot)); host.redraw(); };
    return [
      well([5, 6, 265, 310]), ...heading("Túi Mật Bảo", [5, 15, 265], { wide: 128, edge: 17 }), line("Chọn Mật Bảo phân giải", [18, 39, 138, 18]), line("(Được chọn nhiều)", [156, 39, 110, 18], { color: GAIN }),
      ...this.bag.draw(host, 21, 59, [59, 257, 149, 20], piles, ({ id, count }) => treasureItem(data, id, count), { press: pick, chosen: this.chosen }), press("Chọn tất cả", [105.5, 279, 72, 23], "plain", pickAll),
      well([278, 5, 270, 310]), ...heading("Phân giải Mật Bảo", [278, 15, 270], { wide: 128, edge: 22 }), line("Chọn Mật Bảo phân giải sẽ hiển thị", [321, 39, 220, 18]), line("Sau phân giải nhận：", [300, 67, 160, 18], { color: YELLOW }),
      line("Bí ngân", [321, 98, 70, 18], { color: GREEN }), line(String(silver), [394, 98, 120, 18], { color: GAIN }), line("Có cơ hội nhận M.Vỡ Phù văn", [321, 118, 220, 18]), line("Có cơ hội nhận Phù văn", [321, 138, 220, 18]),
      Object.assign(press("Phân giải", [383, 166, 60, 23], "plain", start), { disabled: host.isBusy }), rule(300, 198, 220), line("Bí Ngân đang có", [321, 207, 100, 18], { color: YELLOW }), line(String(numberOf(session.self, "decoSilver")), [421, 207, 110, 18], { color: GAIN }),
      press("C.Tạo M.Bảo", [319, 257, 72, 23], "plain", () => this.turn(Part.make)), press("C.Hóa H.Khí", [392, 257, 71, 23], "plain", () => host.go(1)), press("T.Cấp P.Văn", [464, 257, 71, 23], "plain", () => host.go(2, 0)),
    ];
  }
}

export class TreasurePage implements Page {
  private part: number = Part.collect;
  private turn: (part: number) => void = () => undefined;
  private readonly book = new BookPage();
  private readonly breaking = new BreakPage((part) => this.turn(part));
  private readonly parts: readonly Page[] = [this.book, new MakingPage({ toBag: () => this.turn(Part.breakUp), made: () => this.book.forget() }), this.breaking, new ChipsPage()];

  /** What was collected may have changed: it is asked for again. */
  forget(): void { this.book.forget(); }
  draw(host: Host): readonly HTMLElement[] {
    this.turn = (part) => { this.part = part; this.breaking.forget(); host.redraw(); };
    const inside = at(make("div", "well deco-inside", ...this.parts[this.part]!.draw(host)), 25, 88, 555, 325);
    return [tabsAt(choices("Mật Bảo", PARTS, this.part, this.turn), 24, 65, [60, 60, 60, 66]), inside];
  }
}
