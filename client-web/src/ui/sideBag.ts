/** Túi tiện dụng: materials and Ma Tâm lie here instead of in the bag. The handle at the right of the bag opens it. */
import "./sideBag.css";
import { dict } from "../game/battle.ts";
import type { Owned } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { SIDE_BAGS, sideBagOf, type SideBag } from "../game/sideBag.ts";
import { askBox, attempt } from "./ask.ts";
import { number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { line, press, tabsAt } from "./exact.ts";
import { button, slot } from "./frame.ts";
import { explain, see } from "./itemView.ts";
import { at, dropWindow, originalWindow, pager, showWindow, tipOf } from "./original.ts";
import { tabRow } from "./tables.ts";

const [ON_A_PAGE, ACROSS] = [24, 6];
const PAGES = 5;
const COSTS = [10, 50, 100, 200, 500];
const SORT_WAIT = 30_000;
const TWICE = 400;

export class SideBagPanel {
  private box: HTMLElement | undefined;
  private kind = 0;
  private page = 0;
  private chosen = 0;
  private bags: readonly [SideBag, SideBag] | undefined;
  private turn = 0;
  private pressed = { place: 0, at: 0 };
  private sortedAt = -SORT_WAIT;
  private readonly body = make("div", "side-bag-body");
  private readonly turner = pager((step) => { this.page += step; this.chosen = 0; this.redraw(); });
  /** chosen gives the place of the thing that is chosen in the bag. */
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly inBag: () => number | undefined) {
    session.listen("updateTempBags", (value) => this.take(dict(value)));
  }

  toggle(): void {
    if (this.box) return this.close();
    const tabs = tabRow("Túi tiện dụng", SIDE_BAGS.map(({ name }) => ({ name })), (index) => { [this.kind, this.page, this.chosen] = [index, 0, 0]; this.redraw(); });
    tabs.querySelectorAll<HTMLElement>("button")[this.kind]?.click();
    this.box = originalWindow("Túi tiện dụng", { width: 278, height: 400 }, () => this.close(), tabsAt(tabs, 21, 33, [90, 90]), this.body, at(this.turner.view, 64, 373));
    this.box.classList.add("side-bag");
    showWindow(this.ui, this.box);
    this.redraw();
    this.session.ask("getTBag").then((all) => this.take(all)).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  close(): void { this.turn += 1; dropWindow(this.box); this.box = undefined; }

  private take(all: ReturnType<typeof dict>): void {
    this.bags = [sideBagOf(all), sideBagOf(dict(all.mx))];
    this.redraw();
  }
  private readonly redraw = (): void => { void this.draw().catch((error: unknown) => this.tell(wordsOf(error))); };
  private async draw(): Promise<void> {
    const turn = ++this.turn;
    if (!this.box) return;
    const rules = SIDE_BAGS[this.kind]!;
    const bag = this.bags?.[this.kind] ?? { pages: 0, size: 0, things: new Map<number, Owned>() };
    const count = Math.max(1, Math.ceil(bag.size / ON_A_PAGE));
    this.page = Math.min(this.page, count - 1);
    const first = this.page * ON_A_PAGE + 1;
    const places = Array.from({ length: Math.max(0, Math.min(ON_A_PAGE, bag.size - first + 1)) }, (_, index) => first + index);
    const seen = new Map(await Promise.all(places.flatMap((place) => { const thing = bag.things.get(place); return thing ? [see(thing).then((one) => [place, one] as const)] : []; })));
    if (turn !== this.turn || !this.box) return;
    this.turner.show(this.page, count);
    const isFull = bag.things.size >= bag.size;
    const cost = COSTS[bag.pages];
    this.body.replaceChildren(
      at(make("div", "area words scroll", rules.words), 15, 52, 248, 96), this.sorter(),
      line(`${bag.things.size}/${bag.size}`, [203, 153, 60, 18], { color: isFull ? "#ff5a4a" : "#3df53d", align: "right" }),
      ...Array.from({ length: PAGES }, (_, index) => { const one = at(slot(index < bag.pages ? undefined : "locked"), 15 + index * 35, 174); one.append(make("small", "", "Túi")); return one; }),
      ...(cost === undefined ? [] : [at(make("i", "coin gold"), 196, 172), line(number.format(cost), [217, 170, 50, 18]), press("Mở", [197, 189, 50, 23], "plain", () => this.open(cost))]),
      at(make("div", "well"), 15, 209, 248, 174),
      ...places.map((place, index) => {
        const one = seen.get(place);
        const element = at(slot(one?.item, () => (one ? this.press(place) : this.put(place))), 27 + (index % ACROSS) * 38, 217 + Math.floor(index / ACROSS) * 38);
        element.ariaPressed = String(place === this.chosen);
        element.addEventListener("dragover", (event) => event.preventDefault());
        element.addEventListener("drop", (event) => { event.preventDefault(); const from = Number(event.dataTransfer?.getData("text/plain")); if (from > 0) this.send(rules.put, from, place); });
        return element;
      }),
    );
    const one = seen.get(this.chosen);
    tipOf(this.box, one && explain(one, button("Lấy ra", "main", () => this.send(rules.take, this.chosen))), this.body.querySelector('[aria-pressed="true"]'), () => { this.chosen = 0; this.redraw(); });
  }
  private sorter(): HTMLElement {
    if (this.kind === 1) return press("Mở nhanh", [15, 150, 65, 23], "plain", () => askBox(this.ui, "Mở nhanh", "Có muốn mở nhanh tất cả Ma Tâm trong túi? Thao tác không thể hoàn tác.", "Mở", () => this.send("oneKeyOpenAllMXTemp")));
    return press("Sắp xếp", [15, 150, 55, 23], "plain", () => {
      const left = Math.ceil((this.sortedAt + SORT_WAIT - performance.now()) / 1000);
      if (left > 0) return this.tell(`Hãy đợi ${left} giây nữa rồi sắp xếp.`);
      this.sortedAt = performance.now();
      this.send("tempBagSort");
    });
  }
  /** One press explains a thing, two quick ones bring it to the bag. */
  private press(place: number): void {
    const now = performance.now();
    const isSecond = this.pressed.place === place && now - this.pressed.at < TWICE;
    this.pressed = { place, at: isSecond ? 0 : now };
    if (isSecond) return this.send(SIDE_BAGS[this.kind]!.take, place);
    this.chosen = this.chosen === place ? 0 : place;
    this.redraw();
  }
  private put(place: number): void {
    const from = this.inBag();
    if (from === undefined) return this.tell("Hãy kéo món đồ từ túi vào đây, hoặc chọn món trong túi rồi bấm ô trống này.");
    this.send(SIDE_BAGS[this.kind]!.put, from, place);
  }
  private open(cost: number): void {
    askBox(this.ui, "Mở ô túi", `Xác nhận trả ${number.format(cost)} Vcoin để mở ô túi mới?`, "Mở", () => {
      if (Number(this.session.self.gold ?? 0) < cost) return this.tell("Không đủ Vcoin.");
      this.send(SIDE_BAGS[this.kind]!.open);
    });
  }
  private send(call: string, ...places: readonly number[]): void {
    this.chosen = 0;
    void attempt(this.session, this.tell, this.session.ask(call, ...places).then(() => this.redraw()), "Chưa làm được.");
  }
}
