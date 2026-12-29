/** "Phù Văn" as the third page of the original: raising a rune with experience (RuneBagUpLvl), and breaking runes up for it (RuneClickBag). */
import { RuneBag, type Pile } from "../game/deco.ts";
import { numberOf } from "../game/hero.ts";
import { askBox } from "./ask.ts";
import { dragged, takesDrops } from "./carry.ts";
import { choices, drawn, fromBag, fromHole, GAIN, go, hole, mixed, Places, toggled, YELLOW, type Host, type Page, well } from "./decoParts.ts";
import { runeItem } from "./decoThings.ts";
import { BAGS } from "./decoVessel.ts";
import { line, press, tabsAt, type Spot } from "./exact.ts";

const Part = { raise: 0, resolve: 1 } as const;
/** From this quality on a rune is not broken up without a question. */
const PRECIOUS = 4;
const HOLES = { rows: 3, across: 68, down: 68, size: 63, isRound: true } as const;

export class RunesPage implements Page {
  part: number = Part.raise;
  private bag: number = RuneBag.character;
  private chosen: ReadonlySet<number> = new Set();
  private readonly raising = new Places({ ...HOLES, columns: 5 });
  private readonly resolving = new Places({ ...HOLES, columns: 8 });

  draw(host: Host): readonly HTMLElement[] {
    const parts = choices("Phù Văn", ["Thăng cấp Phù Văn", "Phân giải Phù Văn"], this.part, (index) => { [this.part, this.chosen] = [index, new Set()]; host.redraw(); });
    return [drawn(host.data.pictures.narrow, [15, 60, 570, 360]), tabsAt(parts, 24, 63, [112, 112]), well([20, 83, 560, 330]), ...(this.part === Part.raise ? this.raise(host) : this.resolve(host))];
  }
  private bagTabs(host: Host, left: number, top: number): HTMLElement { return tabsAt(choices("Túi phù văn", BAGS, this.bag, (index) => { [this.bag, this.chosen] = [index, new Set()]; host.redraw(); }), left, top, [60, 60]); }
  private piles(host: Host): readonly Pile[] { return host.calls.runes.bags[this.bag]!; }

  private raise(host: Host): readonly HTMLElement[] {
    const { data, calls, session } = host;
    const row = data.runes[calls.runes.anvil];
    const back = (): void => { if (row && !host.isBusy) host.act(() => calls.fromAnvil(row[1] - 1)); };
    const put = (at: number): void => { if (!host.isBusy) host.act(() => calls.toAnvil(at, this.bag)); };
    const pager: Spot = [321.5, 356, 149, 20];
    const place = hole(runeItem(data, calls.runes.anvil), [94, 159, 63], row && back);
    if (row) dragged(place, fromHole.of(0));
    takesDrops(place, (lifted) => { const from = fromBag.at(lifted); if (from !== undefined) put(from); });
    return [
      drawn(data.pictures.anvil, [15, 63, 223, 277]), place, line("Kéo phù văn đặt vào", [40, 226, 170, 18], { align: "center", color: YELLOW }),
      mixed(`Exp phù văn có：{${GAIN}|${numberOf(session.self, "runeExp")}}`, [70, 254, 150, 18]), line(`Exp thăng cấp: ${row?.[7] ?? 0}`, [69, 273, 150, 18], { color: GAIN }),
      Object.assign(go(host, "Thăng cấp Phù Văn", [92, 301, 114, 23], () => calls.raise()), { disabled: host.isBusy || !row || !data.runes[row[8]] }), this.bagTabs(host, 227, 88), well([217, 108, 360, 300]),
      ...this.raising.draw(host, 227, 131, pager, this.piles(host), ({ id, count }) => runeItem(data, id, count), { press: (pile) => put(pile.at), isLifted: true, takes: (lifted) => { if (fromHole.at(lifted) !== undefined) back(); } }), go(host, "Sắp xếp túi", [488, 373, 70, 22], () => calls.arrange(this.bag), "blue"),
    ];
  }

  private resolve(host: Host): readonly HTMLElement[] {
    const { data, calls } = host;
    const piles = this.piles(host);
    const chosen = piles.filter(({ at: spot }) => this.chosen.has(spot));
    const won = chosen.reduce((sum, { id, count }) => sum + (data.runes[id]?.[6] ?? 0) * count, 0);
    const pick = ({ at: spot }: Pile): void => { this.chosen = toggled(this.chosen, spot); host.redraw(); };
    const done = (): void => host.act(async () => { await calls.resolveRunes(chosen, this.bag); this.chosen = new Set(); });
    const start = (): void => {
      if (chosen.length === 0) return;
      if (!chosen.some(({ id }) => (data.runes[id]?.[2] ?? 0) >= PRECIOUS)) return done();
      askBox(host.ui, "Phân giải Phù Văn", `Trong ${chosen.length} ô đã chọn có phù văn tím hoặc cam. Phân giải nhận ${won} exp phù văn, xác nhận?`, done);
    };
    /** Only the page that shows, as in the original; pressed again it takes them out. */
    const pickAll = (): void => {
      const here = this.resolving.shown(piles).map(({ at: spot }) => spot);
      const areAll = here.every((spot) => this.chosen.has(spot));
      this.chosen = new Set(areAll ? [...this.chosen].filter((spot) => !here.includes(spot)) : [...this.chosen, ...here]);
      host.redraw();
    };
    return [
      this.bagTabs(host, 31, 91), well([30, 111, 550, 295]), ...this.resolving.draw(host, 36, 119, [231.5, 323, 149, 20], piles, ({ id, count }) => runeItem(data, id, count), { press: pick, chosen: this.chosen }), go(host, "Sắp xếp túi", [440, 320, 70, 23], () => calls.arrange(this.bag)),
      line("Nhấn vào phù văn để chọn (có thể chọn nhiều)", [170, 343, 280, 18], { align: "center", color: YELLOW }), line(`Phân giải nhận exp phù văn：${won}`, [170, 358, 280, 18], { align: "center" }),
      Object.assign(press("Chọn hết", [249, 376, 58, 23], "plain", pickAll), { disabled: host.isBusy }), Object.assign(press("Phân giải Phù Văn", [315.5, 376, 107, 23], "plain", start), { disabled: host.isBusy }),
    ];
  }
}
