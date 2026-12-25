/** The window "Sao Lấp Lánh" in the places of the original: a row for each bundle, with its parts, the total and the button to buy it. */
import "./bundlePanel.css";
import { buyBundle, readBundles, totalOf, type Bundle } from "../game/bundles.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { make } from "./dom.ts";
import { box, line, press } from "./exact.ts";
import { slot } from "./frame.ts";
import { see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const [SIZE, BRIGHT, NAME] = [{ width: 635, height: 480 }, "#fffa7a", "#1deefb"];
const ROW_HEIGHT = 100;
const PARTS_LEFT = 120;
/** Where each part starts, counted from the first one. */
const PART_LEFT = [0, 80, 175, 270] as const;
const two = (count: number): string => String(count).padStart(2, "0");
const timeWords = (time: number): string => { const day = new Date(time); return `${two(day.getMonth() + 1)}/${day.getDate()} ${two(day.getHours())}:${two(day.getMinutes())}`; };

export class BundlePanel {
  private window: HTMLElement | undefined;
  private bundles: readonly Bundle[] = [];
  private seen: readonly (readonly Seen[])[] = [];
  private readonly left = new Map<number, ReadonlySet<number>>();
  private isBusy = false;
  private readonly rows = make("div", "bundles scroll");
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.window) return this.close();
    if (!this.isBusy) this.act(this.open(), "Chưa mở được Sao Lấp Lánh.");
  }
  private close(): void { dropWindow(this.window); this.window = undefined; }
  private async open(): Promise<void> {
    this.bundles = await readBundles(this.session);
    this.seen = await Promise.all(this.bundles.map(({ parts }) => Promise.all(parts.map(({ thing }) => see(thing)))));
    this.left.clear();
    const ends = this.bundles.at(-1)?.ends;
    this.window = originalWindow("Sao Lấp Lánh", SIZE, () => this.close(), at(this.rows, 5, 40, 625, 394), line(ends === undefined ? "" : `Thời hạn sự kiện đến${timeWords(ends)}`, [220, 450, 300, 20], { color: "#f00" }));
    this.draw();
    showWindow(this.ui, this.window);
  }
  private act(asked: Promise<unknown>, failed: string): void {
    this.isBusy = true;
    if (this.window) this.draw();
    void attempt(this.session, this.tell, asked, failed).finally(() => { this.isBusy = false; if (this.window) this.draw(); });
  }
  private draw(): void {
    const from = this.rows.scrollTop;
    this.rows.replaceChildren(...this.bundles.map((bundle, place) => this.row(bundle, place)));
    this.rows.scrollTop = from;
  }
  private prices(before: number, now: number, coin: string, left: number, top: number, step: number, size: number): readonly HTMLElement[] {
    const last = line(`Giá Mới${now}${coin}`, [left, top + step, 90, 18], { color: NAME });
    last.replaceChildren("Giá Mới", make("em", "", String(now)), coin);
    return [line(`Giá Gốc${before}${coin}`, [left, top, 90, 18], { color: NAME, size }), last, at(make("i", "bundle-line"), left, top + 9, 70, 1)];
  }
  private row(bundle: Bundle, place: number): HTMLElement {
    const left = this.left.get(place) ?? new Set<number>();
    const { before, now, less } = totalOf(bundle, left);
    const parts = bundle.parts.slice(0, PART_LEFT.length).flatMap((part, index) => {
      const [x, shift] = [PARTS_LEFT + PART_LEFT[index]!, index > 0 ? 25 : 10];
      const choice = part.isFree ? [box("", [x + 27, 20, 18, 18], !left.has(index), () => { this.left.set(place, new Set(left.has(index) ? [...left].filter((one) => one !== index) : [...left, index])); this.draw(); })] : [];
      return [...(index > 0 ? [line("+", [x + 5, 20, 20, 22], { size: 15, color: BRIGHT })] : []), ...choice, at(slot(this.seen[place]?.[index]?.item, () => undefined), x + (index > 0 ? 48 : 35), 10), ...this.prices(part.before, part.now, bundle.coin, x + shift, 50, 20, 12)];
    });
    const buy = press(`Mua${bundle.bought}/${bundle.most}`, [PARTS_LEFT + 403, 62, 65, 23], "pay", () => askBox(this.ui, "Sao Lấp Lánh", `Xác định mua Nhóm${bundle.name}`, "Đồng ý", () => this.buy(bundle, place, left)));
    buy.disabled = this.isBusy || bundle.bought >= bundle.most;
    const row = make("section", "bundle", line(`Nhóm${bundle.name}`, [40, 35, 75, 20], { size: 14, color: NAME }), at(make("div", "well"), PARTS_LEFT, 5, 485, 90), ...parts, line("=", [PARTS_LEFT + 380, 20, 20, 22], { size: 15, color: BRIGHT }),
      ...this.prices(before, now, bundle.coin, PARTS_LEFT + 400, 13, 17, 11), line(`Giảm:${less}${bundle.coin}`, [PARTS_LEFT + 400, 47, 90, 18], { size: 11, color: NAME }), buy);
    row.style.height = `${ROW_HEIGHT}px`;
    return row;
  }
  private buy(bundle: Bundle, place: number, left: ReadonlySet<number>): void {
    this.act(buyBundle(this.session, bundle, left).then((bought) => { this.bundles = this.bundles.map((one, index) => (index === place ? { ...one, bought } : one)); }), "Chưa mua được. Hãy xem lại số vàng và chỗ trống trong túi.");
  }
}
