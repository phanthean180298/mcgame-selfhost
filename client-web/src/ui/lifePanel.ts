/** Life skills ("Sản xuất") in the places of the original: levels, recipes, and what a recipe needs and makes, for cooking and for medicine. */
import "./workshopPanel.css";
import "./lifePanel.css";
import type { Owned } from "../game/items.ts";
import { COOK, craftLevel, dishesOf, DOCTOR, fitsNeed, knows, makeDish, pilesFor, practiceOf, TOP_LEVEL, type Craftsman, type Dish } from "../game/lifeSkill.ts";
import type { Session } from "../game/session.ts";
import { bagOf, Workshop } from "../game/workshop.ts";
import { Bench, label, sample, type Page } from "./bench.ts";
import { craftData, number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const SIZE = { width: 384, height: 392 };
/** The original lets the bar run this long for every dish. */
const WORK_TIME = 2000;
const PLACES = [10, 66, 122];
const [ALL, KNOWN] = ["all", "known"];

function craftPage(bench: Bench, craftsman: Craftsman, dishes: readonly Dish[], isOpen: () => boolean): Page {
  const { session } = bench;
  let level = 1;
  let dish: Dish | undefined;
  let placed: readonly number[] = [];
  /** Nothing while the bar does not run. */
  let running: { stop: boolean; readonly all: boolean } | undefined;
  const [levels, list] = [make("div", "work-list scroll"), make("div", "work-list scroll")];
  const filter = make("select", "work-class", Object.assign(make("option", "", "Tất cả"), { value: ALL }), Object.assign(make("option", "", "Đã học"), { value: KNOWN }));
  filter.ariaLabel = "Công thức";
  filter.addEventListener("change", () => { choose(undefined); });
  const [detail, foot] = [make("div", "area"), make("div", "area")];
  const state = make("p", "work-center");
  const view = make("div", "work-page", at(state, 6, 6, 352), at(levels, 6, 26, 62, 236), at(list, 72, 26, 108, 206), at(filter, 72, 238, 108), at(detail, 184, 26, 174, 236), at(foot, 6, 266, 352, 38));

  const choose = (next: Dish | undefined): void => { [dish, placed] = [next, []]; bench.closeTip(); draw(); };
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
          if (all && !full(one)) fill(one);
        } while (all && full(one));
      } finally {
        running = undefined;
        if (made > 0) bench.tell(`Đã làm xong ${made} phần ${one[1]}.`);
      }
    });
  };
  const drawDetail = (one: Dish): void => {
    const [, , , makes, beside, needs] = one;
    const show = (template: number) => (from: HTMLElement): void => bench.show(sample(false, template), from);
    const known = knows(one, session.learned);
    const piles = pilesOf(one);
    const pick = (index: number) => (from: HTMLElement): void => {
      if (running) return;
      bench.pick("Nguyên liệu", bagOf(session.things, fitsNeed(needs[index]!)), from, (thing) => { placed = needs.map((_, place) => (place === index ? thing?.id ?? 0 : placed[place] ?? 0)); draw(); }, piles[index] !== undefined);
    };
    detail.replaceChildren(
      label("Nhận được", 8, 6), bench.place("Nhận được", sample(false, makes), 10, 24, show(makes)),
      ...(beside > 0 && known ? [label("Sản phẩm phụ", 84, 6), bench.place("Sản phẩm phụ", sample(false, beside), 100, 24, show(beside))] : []),
      ...(known ? [
        label("Nguyên liệu cần", 8, 66), ...needs.map(([template, count], index) => bench.place("Nguyên liệu cần", sample(false, template, 0, count), PLACES[index]!, 84, show(template))),
        label("Đặt nguyên liệu", 8, 126), ...piles.map((pile, index) => bench.place("Đặt nguyên liệu", pile, PLACES[index]!, 144, pick(index))),
        at(bench.action("Tự đặt ng.liệu", "plain", true, () => { fill(one); if (!full(one)) bench.tell("Không đủ nguyên liệu trong túi."); draw(); }), 28, 198, 118),
      ] : [at(make("p", "soft work-unknown", "Chưa học công thức này. Dùng sách dạy công thức trong túi để học."), 10, 80, 154)]));
  };
  const drawFoot = (): void => {
    const piles = dish && full(dish);
    const ready = dish !== undefined && piles !== undefined && knows(dish, session.learned);
    const stop = (): void => { if (running) running.stop = true; draw(); };
    const words = running ? make("div", "work-bar", make("i"), make("span", "", running.stop ? "Đang dừng..." : "Đang làm..."))
      : make("p", "soft", ready && piles.some(({ bound }) => bound) ? "Có nguyên liệu khóa nên thành phẩm sẽ khóa." : "");
    const last = running?.all ? button("Dừng", "plain", stop) : bench.action("Làm hết", "plain", ready, () => cook(dish!, true));
    foot.replaceChildren(at(words, 10, 6, 196, 26), at(bench.action("Làm", "main", ready, () => cook(dish!, false)), 212, 6, 54), at(last, 272, 6, 72));
  };
  function draw(): void {
    const own = craftLevel(craftsman, session.learned);
    state.textContent = own > 0 ? `${craftsman.name} cấp ${own} · Độ thành thạo ${number.format(practiceOf(craftsman, session.self))}` : `Chưa học kỹ năng ${craftsman.name}.`;
    levels.replaceChildren(...Array.from({ length: TOP_LEVEL }, (_, index) => line(`Cấp ${index + 1}`, level === index + 1, () => { level = index + 1; list.scrollTop = 0; choose(undefined); }, own > index ? "" : "later")));
    const shown = dishesOf(dishes, level, filter.value === KNOWN, session.learned);
    filter.disabled = running !== undefined;
    list.replaceChildren(...(shown.length > 0 ? shown.map((one) => line(one[1], one === dish, () => choose(one), knows(one, session.learned) ? "" : "later")) : [make("p", "soft", "Chưa học công thức nào ở cấp này.")]));
    if (dish) drawDetail(dish);
    else detail.replaceChildren(at(make("p", "soft work-unknown", "Chọn món muốn làm."), 10, 80, 154));
    drawFoot();
  }
  return { view, draw };
}

export class LifePanel {
  private box: HTMLElement | undefined;
  private turn = 0;
  private page: Page | undefined;
  private readonly work: Workshop;
  private readonly draw = (): void => this.page?.draw();
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) { this.work = new Workshop(session); }

  private changes(): readonly Set<() => void>[] { return [this.session.thingsChanged, this.session.skillsChanged, this.session.selfChanged]; }
  toggle(): void {
    if (this.box) return this.close();
    const turn = ++this.turn;
    craftData().then((craft) => {
      if (turn !== this.turn || this.box) return;
      const body = at(make("div", "area work-body"), 10, 66, 364, 312);
      const box = originalWindow("Kỹ năng sống", SIZE, () => this.close());
      box.classList.add("workshop", "life");
      const bench = new Bench(this.session, craft, this.work, box, this.tell, this.draw);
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
    dropWindow(this.box);
    [this.box, this.page] = [undefined, undefined];
  }
}
