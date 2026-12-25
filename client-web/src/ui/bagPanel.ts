/** The bag: nine pages of places, the money, and what can be done with the chosen thing. */
import "./bagPanel.css";
import { forPet, freePlace, hindrance, pagesOf, useOf, type Choice, type Choices, type Page } from "../game/bag.ts";
import type { Owned } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { itemRow, number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button, panel, slot, tabs } from "./frame.ts";
import { explain, see, type Seen } from "./itemView.ts";

const MONEY = [["moneyBind", "N.phiếu"], ["money", "Bạc"], ["goldBind", "K.phiếu"], ["gold", "Vcoin"]] as const;
const SORT_WAIT = 30_000;
const TWICE = 400;
const VIETNAMESE = /[^\x00-\x7f]/;

export class BagPanel {
  private box: HTMLElement | undefined;
  private pages: readonly Page[] = [];
  private grids: readonly HTMLElement[] = [];
  private readonly about = make("div", "bag-about");
  private readonly money = make("div", "bag-money");
  private page = 0;
  private chosen = 0;
  private turn = 0;
  private pressed = { id: 0, at: 0 };
  private sortedAt = -SORT_WAIT;
  private readonly drawMoney = (): void => this.money.replaceChildren(...MONEY.map(([key, name]) => make("p", "", make("span", "", name), make("b", "field", number.format(Number(this.session.self[key] ?? 0))))));
  private readonly draw = (): void => { void this.drawPage().catch((error: unknown) => this.tell(wordsOf(error))); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.onChoices = (choices) => this.offer(choices);
  }

  toggle(): void {
    if (this.box) return this.close();
    this.pages = pagesOf(this.session.self);
    this.grids = this.pages.map(({ name }) => { const grid = make("div", "slots well"); grid.dataset.page = name; return grid; });
    [this.page, this.chosen] = [0, 0];
    const heads = tabs(this.pages.map(({ name }, index) => ({ name, body: this.grids[index]!, shown: () => { this.page = index; if (this.box) this.draw(); } })));
    this.takeDrops(heads);
    const left = make("div", "bag-left", heads, this.money, make("div", "row", this.sortButton()));
    this.box = panel("Túi đồ", () => this.close(), make("div", "bag-body", left, this.about));
    this.box.classList.add("bag", "window");
    this.ui.append(this.box);
    this.session.thingsChanged.add(this.draw);
    this.session.selfChanged.add(this.drawMoney);
    this.drawMoney();
    this.draw();
    this.box.querySelector<HTMLElement>(".close")!.focus({ preventScroll: true });
  }
  close(): void {
    this.turn += 1;
    this.session.thingsChanged.delete(this.draw);
    this.session.selfChanged.delete(this.drawMoney);
    this.box?.remove();
    this.box = undefined;
  }

  private async drawPage(): Promise<void> {
    const turn = ++this.turn;
    const { places, open } = this.pages[this.page]!;
    const here = new Set(places);
    const things = [...this.session.things.values()];
    const seen = new Map((await Promise.all(things.filter((one) => here.has(one.place) || one.id === this.chosen).map(see))).map((one) => [one.thing.id, one]));
    if (turn !== this.turn) return;
    const byPlace = new Map([...seen.values()].map((one) => [one.thing.place, one]));
    const one = seen.get(this.chosen);
    const grid = this.grids[this.page]!;
    const focused = grid.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.place : undefined;
    grid.replaceChildren(...places.map((place) => this.place(place, byPlace.get(place), open, one)));
    if (focused) grid.querySelector<HTMLElement>(`[data-place="${focused}"]`)?.focus({ preventScroll: true });
    if (!one) this.chosen = 0;
    this.about.replaceChildren(one ? explain(one, ...this.actions(one)) : make("p", "soft", open ? "Chọn một món đồ để xem." : "Ngăn này chưa mở."));
    this.about.classList.toggle("empty", !one);
  }
  private place(place: number, here: Seen | undefined, open: boolean, chosen: Seen | undefined): HTMLElement {
    if (!here && !open) return slot("locked");
    const element = slot(here?.item, () => {
      if (here) this.press(here.thing.id);
      else if (chosen) this.run(this.session.moveThing(chosen.thing.place, place), "Chưa chuyển được.");
    });
    element.dataset.place = String(place);
    if (!here) { element.tabIndex = chosen ? 0 : -1; if (chosen) element.ariaLabel = "Chuyển vào ô trống này"; return element; }
    element.ariaPressed = String(here.thing.id === this.chosen);
    element.draggable = true;
    element.addEventListener("dragstart", (event) => event.dataTransfer?.setData("text/plain", String(place)));
    return element;
  }
  /** One press shows a thing or puts it away, two quick ones use it as in the original. */
  private press(id: number): void {
    const now = performance.now();
    const twice = this.pressed.id === id && now - this.pressed.at < TWICE;
    this.pressed = { id, at: twice ? 0 : now };
    this.chosen = !twice && this.chosen === id ? 0 : id;
    if (!twice) return this.draw();
    this.drawPage().then(() => this.about.querySelector<HTMLElement>(".btn.main")?.click()).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  /** A thing can be dragged to a place or onto the head of another page. */
  private takeDrops(heads: DocumentFragment): void {
    const accept = (element: HTMLElement, take: (from: number, event: DragEvent) => void): void => {
      element.addEventListener("dragover", (event) => event.preventDefault());
      element.addEventListener("drop", (event) => {
        event.preventDefault();
        const from = Number(event.dataTransfer?.getData("text/plain"));
        if (this.pages.some(({ places }) => places.includes(from))) take(from, event);
      });
    };
    heads.querySelectorAll<HTMLElement>("[role=tab]").forEach((head, index) => accept(head, (from) => this.run(this.session.moveToPage(from, index + 1), "Chưa chuyển được.")));
    for (const grid of this.grids) accept(grid, (from, { target }) => {
      const to = Number((target as Element).closest<HTMLElement>("[data-place]")?.dataset.place);
      if (to && to !== from) this.run(this.session.moveThing(from, to), "Chưa chuyển được.");
    });
  }

  private actions(one: Seen): readonly HTMLElement[] {
    const { thing, row } = one;
    const { session } = this;
    const use = useOf(thing, row[6], row[7]);
    const using = (count: number, onPet: boolean): void => this.run(session.use(thing.id, count, onPet), "Chưa dùng được vật phẩm này.");
    const press = (): void => {
      const stop = hindrance(session.self, row[3], row[5]);
      if (stop) return this.tell(stop);
      if (use === "wear") return this.run(session.wear(thing.id), "Chưa mặc được.");
      if (use === "missing") return this.tell("Cách dùng món này chưa có trong bản mới.");
      if (use === "many") return this.askCount("Dùng", thing.count, thing.count, (count) => using(count, false));
      if (use === "ask") return this.askYes("Tẩy điểm?", () => using(1, false));
      if (use === "one") return using(1, false);
      this.run(session.useSpecial(use === "target" ? "itemToTarget" : use === "invitation" ? "useWeddingBag" : "useRedBag", thing.id), "Chưa dùng được vật phẩm này.");
    };
    return [
      ...(use ? [button(use === "wear" ? "Mặc" : "Dùng", "main", press)] : []),
      ...(forPet(row[6]) ? [button("Dùng cho pet", use ? "plain" : "main", () => (session.pet ? using(1, true) : this.tell("Hiện không có pet đang trong trạng thái chiến đấu.")))] : []),
      ...(thing.count > 1 ? [button("Tách", "plain", () => this.askCount("Tách", 1, thing.count - 1, (count) => this.split(thing, count)))] : []),
      ...(thing.bound ? [] : [button("Khóa", "plain", () => this.askYes("Khóa rồi không giao dịch được.", () => this.run(session.bind(thing.id), "Chưa khóa được.")))]),
      button("Vứt bỏ", "plain", () => this.askDrop(thing)),
    ];
  }
  private split(thing: Owned, count: number): void {
    const to = freePlace(this.session.things, this.pages, thing.place);
    if (to === undefined) return this.tell("Bạn không có đủ chỗ trống trong túi đồ!");
    this.run(this.session.split(thing.place, to, count), "Chưa tách được.");
  }
  private sortButton(): HTMLElement {
    return button("Sắp xếp", "plain", () => {
      const left = Math.ceil((this.sortedAt + SORT_WAIT - performance.now()) / 1000);
      if (left > 0) return this.tell(`Hãy đợi ${left} giây nữa rồi sắp xếp.`);
      this.sortedAt = performance.now();
      this.run(this.session.sortBag(), "Chưa sắp xếp được.");
    });
  }

  /** Takes the place of the buttons until it is answered. */
  private ask(yes: string, words: readonly HTMLElement[], done: () => void): void {
    const row = this.about.querySelector(".row");
    const form = make("form", "bag-ask", ...words, make("div", "row", button("Thôi", "plain", this.draw), Object.assign(button(yes, "main", () => undefined), { type: "submit" })));
    form.addEventListener("submit", (event) => { event.preventDefault(); done(); });
    row?.replaceWith(form);
    form.scrollIntoView({ block: "nearest" });
    (form.querySelector("input") ?? form.querySelector("button"))?.focus();
  }
  private askYes(words: string, done: () => void): void { this.ask("Đồng ý", [make("p", "", words)], () => { this.draw(); done(); }); }
  private askCount(verb: string, first: number, most: number, done: (count: number) => void): void {
    const count = Object.assign(make("input"), { type: "number", min: "1", max: String(most), value: String(first), required: true, inputMode: "numeric", ariaLabel: "Số lượng" });
    this.ask(verb, [make("p", "", `Số lượng (tối đa ${most})`), count], () => { this.draw(); done(count.valueAsNumber); });
  }
  /** Throwing away is asked for with the second password, as in the original. */
  private askDrop(thing: Owned): void {
    const word = Object.assign(make("input"), { type: "password", required: true, placeholder: "Mật khẩu cấp 2", ariaLabel: "Mật khẩu cấp 2", autocomplete: "off" });
    this.ask("Vứt bỏ", [make("p", "", "Vứt rồi không lấy lại được."), word], () => this.run(this.session.drop(thing.id, word.value), "Chưa vứt được. Hãy xem lại mật khẩu cấp 2."));
  }

  /** The server often sends its own note with a refusal, and some of its reasons are English. */
  private run(asked: Promise<void>, failed: string): void {
    const { notes } = this.session;
    asked.catch((error: unknown) => {
      if (this.session.notes !== notes) return;
      const words = wordsOf(error);
      this.tell(VIETNAMESE.test(words) ? words : failed);
    });
  }

  /** A bag with choices: one thing is picked at a time until nothing more may be taken. */
  private offer({ bag, picks, list }: Choices): void {
    this.ui.querySelector(".choices")?.remove();
    const places = make("div", "slots well");
    const words = make("p", "", `Chọn ${picks} món.`);
    const box = panel("Chọn quà", () => box.remove(), words, places);
    box.classList.add("choices", "window");
    const draw = async (left: readonly Choice[], more: number): Promise<void> => {
      words.textContent = `Chọn ${more} món.`;
      places.replaceChildren(...(await Promise.all(left.map(async (choice) => {
        const row = choice.pet ? undefined : await itemRow(choice.equipment, choice.template);
        const name = row?.[0] ?? `Pet ${choice.template}`;
        const press = button("", "plain", () => {
          places.inert = true;
          this.session.pick(bag, choice.at).then((again) => (again ? draw(left.filter((other) => other !== choice), more - 1) : box.remove()))
            .catch((error: unknown) => this.tell(wordsOf(error))).finally(() => { places.inert = false; });
        });
        const picture = Object.assign(make("img"), { src: row?.[1] ? `/art/icons/${row[1]}` : "", alt: "", width: 40, height: 40 });
        press.append(...(row?.[1] ? [picture] : []), `${name}${choice.count > 1 ? ` x${choice.count}` : ""}`);
        return press;
      }))));
    };
    draw(list, picks).then(() => { this.ui.append(box); box.querySelector<HTMLElement>(".close")!.focus({ preventScroll: true }); }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
}
