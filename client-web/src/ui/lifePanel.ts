/** Life skills ("Sản xuất") in the places of the original: levels, recipes, and what a recipe needs and makes, for cooking and for medicine. */
import "./workshopPanel.css";
import "./lifePanel.css";
import type { Owned } from "../game/items.ts";
import { COOK, craftLevel, dishesOf, DOCTOR, fitsNeed, knows, makeDish, pilesFor, TOP_LEVEL, type Craftsman, type Dish } from "../game/lifeSkill.ts";
import type { Session } from "../game/session.ts";
import { bagOf, Workshop } from "../game/workshop.ts";
import type { BagPanel } from "./bagPanel.ts";
import { Bench, label, sample, type Page } from "./bench.ts";
import { craftData } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { isUpright, tabRow } from "./tables.ts";

const SIZE = { width: 397, height: 355 };
/** The body of the window. The places below count from the corner of the window. */
const BODY = { left: 15, top: 60, width: 367, height: 280 };
/** The original lets the bar run this long for every dish. */
const WORK_TIME = 2000;
const PLACES = [204, 249, 294];
const [ALL, KNOWN] = ["all", "known"];
const UNKNOWN = "Chưa học công thức này. Dùng sách dạy công thức trong túi để học.";

function craftPage(bench: Bench, craftsman: Craftsman, dishes: readonly Dish[], isOpen: () => boolean): Page {
  const { session } = bench;
  let level = 1;
  let dish: Dish | undefined;
  let placed: readonly number[] = [];
  /** Nothing while the bar does not run. */
  let running: { stop: boolean; readonly all: boolean } | undefined;
  const [levels, list] = [make("div", "work-list scroll framed"), make("div", "work-list scroll framed")];
  const filter = make("select", "work-class", Object.assign(make("option", "", "Tất cả"), { value: ALL }), Object.assign(make("option", "", "Đã học"), { value: KNOWN }));
  filter.ariaLabel = "Công thức";
  filter.addEventListener("change", () => { choose(undefined); });
  const [detail, foot] = [make("div", "work-window"), make("div", "work-window")];
  const inside = at(make("div", "work-window", at(levels, 22, 65, 70, 230), at(list, 96, 65, 95, 200), at(filter, 96, 268, 95), at(make("div", "area"), 194, 65, 181, 230), detail, at(make("div", "area"), 22, 298, 353, 35), foot), -BODY.left, -BODY.top);
  const view = make("div", "work-page", inside);

  /** The materials lie ready as soon as a dish is chosen. */
  const choose = (next: Dish | undefined): void => {
    [dish, placed] = [next, []];
    if (next && knows(next, session.learned)) fill(next);
    bench.closeTip();
    draw();
  };
  const line = (words: string, isOn: boolean, press: () => void, className = ""): HTMLButtonElement => {
    const one = make("button", `work-line ${className}`, words);
    Object.assign(one, { type: "button", ariaPressed: String(isOn), disabled: running !== undefined });
    one.addEventListener("click", press);
    return one;
  };
  const pilesOf = ([, , , , , needs]: Dish): readonly (Owned | undefined)[] => needs.map((need, index) => { const pile = bench.owned(placed[index] ?? 0); return pile && fitsNeed(need)(pile) ? pile : undefined; });
  const fill = (one: Dish): void => { placed = pilesFor(one[5], session.things).map((pile) => pile?.id ?? 0); };
  const full = (one: Dish): readonly Owned[] | undefined => { const piles = pilesOf(one); return piles.every((pile) => pile !== undefined) ? piles as readonly Owned[] : undefined; };

  const cook = (one: Dish, all: boolean): void => {
    const run = { stop: false, all };
    running = run;
    bench.run(async () => {
      let made = 0;
      try {
        do {
          await new Promise((done) => { setTimeout(done, WORK_TIME); });
          const piles = full(one);
          if (run.stop || !isOpen() || !piles) break;
          await makeDish(session, craftsman, one, piles);
          made += 1;
          if (!full(one)) fill(one);
        } while (all && full(one));
      } finally {
        running = undefined;
        if (made > 0) bench.tell(`Đã làm xong ${made} phần ${one[1]}.`);
      }
    });
  };
  const drawDetail = (one: Dish): void => {
    const [, , , makes, beside, needs] = one;
    const known = knows(one, session.learned);
    const piles = pilesOf(one);
    const pick = (index: number) => (from: HTMLElement): void => {
      if (running) return;
      bench.pick("Nguyên liệu", bagOf(session.things, fitsNeed(needs[index]!)), from, (thing) => { placed = needs.map((_, place) => (place === index ? thing?.id ?? 0 : placed[place] ?? 0)); draw(); }, piles[index] !== undefined);
    };
    detail.replaceChildren(
      ...names(), bench.place("Nhận được", sample(false, makes), 204, 95),
      ...(beside > 0 && known ? [label("Sản phẩm phụ", 292, 72, 80), bench.place("Sản phẩm phụ", sample(false, beside), 294, 95)] : []),
      ...PLACES.map((left, index) => { const need = known ? needs[index] : undefined; return bench.place("Nguyên liệu cần", need && sample(false, need[0], 0, need[1]), left, 160); }),
      ...PLACES.map((left, index) => bench.place("Đặt nguyên liệu", piles[index], left, 225, known && needs[index] ? pick(index) : undefined)),
      bench.action("Tự đặt ng.liệu", known || UNKNOWN, 204, 269, 99, () => { fill(one); if (!full(one)) bench.tell("Không đủ nguyên liệu trong túi."); draw(); }, "pay"));
  };
  const names = (): readonly HTMLElement[] => [label("Nhận được vật phẩm", 203, 72, beside() ? 86 : 150), label("Nguyên liệu cần", 203, 134, 150), label("Đặt nguyên liệu", 203, 199, 150)];
  const beside = (): boolean => dish !== undefined && dish[4] > 0;
  const drawFoot = (): void => {
    const piles = dish && full(dish);
    const ready = !dish ? "Hãy chọn món muốn làm." : !knows(dish, session.learned) ? UNKNOWN : piles !== undefined || "Không đủ nguyên liệu.";
    const stop = (): void => { if (running) running.stop = true; draw(); };
    foot.replaceChildren(...(running ? [at(make("div", "work-bar", make("i"), make("span", "", running.stop ? "Đang dừng..." : "Đang làm...")), 37, 306, 188, 18)] : []),
      bench.action("Làm", ready, 235, 304, 50, () => cook(dish!, false)), running?.all ? at(button("Dừng", "plain", stop), 290, 304, 80) : bench.action("Làm hết", ready, 290, 304, 80, () => cook(dish!, true)));
  };
  function draw(): void {
    const own = craftLevel(craftsman, session.learned);
    levels.replaceChildren(...Array.from({ length: TOP_LEVEL }, (_, index) => line(`Cấp ${index + 1}`, level === index + 1, () => { level = index + 1; list.scrollTop = 0; choose(undefined); }, own > index ? "" : "later")));
    const shown = dishesOf(dishes, level, filter.value === KNOWN, session.learned);
    filter.disabled = running !== undefined;
    list.replaceChildren(...(shown.length > 0 ? shown.map((one) => line(one[1], one === dish, () => choose(one), knows(one, session.learned) ? "" : "later")) : [make("p", "soft", "Chưa học công thức nào ở cấp này.")]));
    if (dish) drawDetail(dish);
    else detail.replaceChildren(...names(), bench.place("Nhận được", undefined, 204, 95), ...PLACES.flatMap((left) => [bench.place("Nguyên liệu cần", undefined, left, 160), bench.place("Đặt nguyên liệu", undefined, left, 225)]),
      bench.action("Tự đặt ng.liệu", "Hãy chọn món muốn làm.", 204, 269, 99, () => undefined, "pay"));
    drawFoot();
  }
  return { view, draw };
}

export class LifePanel {
  private box: HTMLElement | undefined;
  private turn = 0;
  private take: ((thing: Owned) => void) | undefined;
  private page: Page | undefined;
  private readonly work: Workshop;
  private readonly draw = (): void => this.page?.draw();
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly bag: BagPanel) { this.work = new Workshop(session); }

  private changes(): readonly Set<() => void>[] { return [this.session.thingsChanged, this.session.skillsChanged, this.session.selfChanged]; }
  toggle(): void {
    if (this.box) return this.close();
    const turn = ++this.turn;
    craftData().then((craft) => {
      if (turn !== this.turn || this.box) return;
      const body = at(make("div", "area work-body"), BODY.left, BODY.top, BODY.width, BODY.height);
      const box = originalWindow("Kỹ năng sống", SIZE, () => this.close());
      box.classList.add("workshop", "life");
      const bench = new Bench(this.session, craft, this.work, box, this.tell, this.draw);
      /** Materials come from the bag: dragged into their place, or with two quick presses. */
      if (!isUpright()) {
        bench.bag = { open: () => this.bag.show(box) };
        this.session.onTwice = this.take = (thing) => { if (!bench.put(thing)) this.tell("Không có ô nào nhận món này."); };
      }
      const isOpen = (): boolean => this.box === box;
      const pages = [craftPage(bench, COOK, craft.life.cook, isOpen), craftPage(bench, DOCTOR, craft.life.medicine, isOpen)];
      const show = (index: number): void => {
        bench.closeTip();
        this.page = pages[index];
        body.replaceChildren(this.page!.view);
        this.draw();
      };
      box.append(at(tabRow("Kỹ năng sống", [{ name: COOK.name }, { name: DOCTOR.name }], show), 25, 40), body);
      this.box = box;
      showWindow(this.ui, box);
      for (const changed of this.changes()) changed.add(this.draw);
      show(0);
    }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  close(): void {
    this.turn += 1;
    for (const changed of this.changes()) changed.delete(this.draw);
    if (this.take && this.session.onTwice === this.take) this.session.onTwice = undefined;
    dropWindow(this.box);
    [this.box, this.page] = [undefined, undefined];
  }
}
