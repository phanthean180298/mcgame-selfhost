/** "Phù Văn": raising a rune with experience, and breaking runes up for it. */
import { amountWords, RuneBag, type Pile } from "../game/deco.ts";
import { numberOf } from "../game/hero.ts";
import { askBox } from "./ask.ts";
import { choices, drawn, GAIN, go, GOLDEN, Places, runeItem, runeName, type Host, type Page, well } from "./decoParts.ts";
import { line, press, tabsAt } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { at } from "./original.ts";

const BAGS = ["Nhân vật", "Pet"] as const;
const Part = { raise: 0, resolve: 1 } as const;
/** From this quality on a rune is not broken up without a question. */
const PRECIOUS = 4;

export class RunesPage implements Page {
  part: number = Part.raise;
  private bag: number = RuneBag.character;
  private chosen: ReadonlySet<number> = new Set();
  private readonly raising = new Places(5, 3, 68);
  private readonly resolving = new Places(8, 3, 68);

  draw(host: Host): readonly HTMLElement[] {
    const parts = choices("Phù Văn", ["Thăng cấp Phù Văn", "Phân giải Phù Văn"], this.part, (index) => { [this.part, this.chosen] = [index, new Set()]; host.redraw(); });
    return [well([20, 86, 560, 324]), tabsAt(parts, 24, 65, [115, 115]), ...(this.part === Part.raise ? this.raise(host) : this.resolve(host))];
  }
  private bagTabs(host: Host, left: number, top: number): HTMLElement { return tabsAt(choices("Túi phù văn", BAGS, this.bag, (index) => { [this.bag, this.chosen] = [index, new Set()]; host.redraw(); }), left, top, [60, 60]); }
  private piles(host: Host): readonly Pile[] { return host.calls.runes.bags[this.bag]!; }

  private raise(host: Host): readonly HTMLElement[] {
    const { data, calls, session } = host;
    const { anvil } = calls.runes;
    const row = data.runes[anvil];
    const next = row && data.runes[row[8]];
    const back = (): void => { if (row && !host.isBusy) host.act(() => calls.fromAnvil(row[1] - 1)); };
    const place = slot(runeItem(data, anvil), row ? back : undefined);
    if (!row) hint(place, "Nhấn phù văn trong túi để đặt vào");
    return [
      drawn(data.pictures.anvil, [26, 92, 195, 200]), at(place, 108, 173, 34, 34), line(row ? runeName(data, anvil) : "Đặt phù văn vào", [26, 100, 195, 18], { align: "center", color: GOLDEN }),
      ...(row ? [line(`Hiệu quả trước: ${amountWords(row[4], row[5])}`, [26, 119, 195, 18], { align: "center", size: 11 }), line(next ? `Hiệu quả sau: ${amountWords(next[4], next[5])}` : "Đã MAX", [26, 135, 195, 18], { align: "center", size: 11, color: GAIN })] : []),
      line(`Exp phù văn có: ${numberOf(session.self, "runeExp")}`, [26, 254, 195, 18], { align: "center" }), line(`Exp thăng cấp: ${next ? row![7] : 0}`, [26, 273, 195, 18], { align: "center" }),
      Object.assign(go(host, "Thăng cấp Phù Văn", [64, 301, 118, 23], () => calls.raise()), { disabled: host.isBusy || !next }), this.bagTabs(host, 227, 89),
      ...this.places(host, this.raising, 227, 118, (pile) => { if (!host.isBusy) host.act(() => calls.toAnvil(pile.at, this.bag)); }), go(host, "Sắp xếp túi", [488, 373, 76, 22], () => calls.arrange(this.bag)),
    ];
  }
  private places(host: Host, places: Places, left: number, top: number, press: (pile: Pile) => void): readonly HTMLElement[] {
    return places.draw(host, left + 16, top + 14, places === this.raising ? [321, 356, 149, 20] : [225, 323, 149, 20], this.piles(host), ({ id, count }) => runeItem(host.data, id, count), press, this.chosen);
  }

  private resolve(host: Host): readonly HTMLElement[] {
    const { data, calls } = host;
    const piles = this.piles(host);
    const chosen = piles.filter(({ at: spot }) => this.chosen.has(spot));
    const won = chosen.reduce((sum, { id, count }) => sum + (data.runes[id]?.[6] ?? 0) * count, 0);
    const pick = ({ at: spot }: Pile): void => { this.chosen = new Set(this.chosen.has(spot) ? [...this.chosen].filter((one) => one !== spot) : [...this.chosen, spot]); host.redraw(); };
    const done = (): void => host.act(async () => { await calls.resolveRunes(chosen, this.bag); this.chosen = new Set(); });
    const start = (): void => {
      if (chosen.length === 0) return host.tell("Hãy chọn phù văn cần phân giải.");
      if (!chosen.some(({ id }) => (data.runes[id]?.[2] ?? 0) >= PRECIOUS)) return done();
      askBox(host.ui, "Phân giải Phù Văn", `Trong ${chosen.length} ô đã chọn có phù văn tím hoặc cam. Phân giải nhận ${won} exp phù văn, xác nhận?`, "Đồng ý", done);
    };
    return [
      this.bagTabs(host, 31, 92), ...this.places(host, this.resolving, 32, 108, pick), go(host, "Sắp xếp túi", [440, 321, 76, 22], () => calls.arrange(this.bag)),
      line("Nhấn vào phù văn để chọn (có thể chọn nhiều)", [120, 343, 360, 18], { align: "center" }), line(`Phân giải nhận exp phù văn: ${won}`, [120, 358, 360, 18], { align: "center", color: GAIN }),
      Object.assign(press("Chọn hết", [240, 379, 66, 23], "main", () => { this.chosen = new Set(this.chosen.size === piles.length ? [] : piles.map(({ at: spot }) => spot)); host.redraw(); }), { disabled: host.isBusy }), Object.assign(press("Phân giải Phù Văn", [315, 379, 115, 23], "main", start), { disabled: host.isBusy }),
    ];
  }
}
