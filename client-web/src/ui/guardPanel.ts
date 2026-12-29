/** "Chiến Thú Hộ Vệ": the board with the five beasts and the pets that may stand there, and the window of one war beast with its five guards. */
import "./guardPanel.css";
import { numberOf } from "../game/hero.ts";
import * as guard from "../game/petGuard.ts";
import { BEASTS, HOLY, type Guard, type GuardData } from "../game/petGuard.ts";
import { idOf, inOrder, type Pet } from "../game/pets.ts";
import { rankOf } from "../game/petTraining.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { autoPress } from "./autoRise.ts";
import { guardData, number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button, slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, pager, showWindow, tipOf } from "./original.ts";
import { colourTabs, ofColour, petItem, petLine, type Colour } from "./petPick.ts";
import { petTip } from "./tips.ts";

const [WIDE, INNER] = [{ width: 640, height: 520 }, { width: 530, height: 330 }];
/** On an upright phone the pets and the numbers stand below the board. */
const TALL = { width: 438, height: 786 };
/** Where the ring of every beast stands on the board. */
const RINGS = [[180, 220], [180, 64], [333, 220], [180, 367], [28, 220]] as const;
const ON_PAGE = 15;
const HOLY_PICTURE = 1;
const picture = (path: string | undefined): HTMLImageElement => Object.assign(make("img"), { src: `/art/icons/${path}`, alt: "" });
type Open = "board" | "beast";

export class GuardPanel {
  private readonly boxes = new Map<Open, HTMLElement>();
  private guard: Guard | undefined;
  private data: GuardData | undefined;
  private beast = 1;
  private colour: Colour;
  private page = 0;
  private isBusy = false;
  private readonly pages = pager((step) => { this.page += step; this.draw(); });
  private readonly draw = (): void => this.redraw();

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.boxes.has("board")) return this.close();
    void this.show().catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async show(): Promise<void> {
    [this.data, this.guard] = await Promise.all([guardData(), guard.readGuard(this.session)]);
    if (this.boxes.has("board")) return;
    this.open("board", originalWindow("Chiến Thú Hộ Vệ", innerWidth < innerHeight && innerWidth < WIDE.width ? TALL : WIDE, () => this.close(), make("div", "guard-board")));
    this.session.petsChanged.add(this.draw);
    this.session.selfChanged.add(this.draw);
  }
  private open(name: Open, box: HTMLElement): void {
    dropWindow(this.boxes.get(name));
    box.classList.add("guard-box");
    this.boxes.set(name, box);
    this.draw();
    showWindow(this.ui, box);
  }
  close(): void {
    this.session.petsChanged.delete(this.draw);
    this.session.selfChanged.delete(this.draw);
    for (const name of [...this.boxes.keys()]) this.shut(name);
  }
  private shut(name: Open): void { dropWindow(this.boxes.get(name)); this.boxes.delete(name); }
  private get all(): readonly Pet[] { return inOrder(this.session.pets); }
  private explain(name: Open, words: HTMLElement | undefined, chosen?: Element | null): void { const box = this.boxes.get(name); if (box) tipOf(box, words, chosen, () => this.explain(name, undefined)); }

  private redraw(): void {
    const { guard: now, data } = this;
    if (!now || !data) return;
    this.boxes.get("board")?.querySelector(".guard-board")?.replaceChildren(...this.board(now, data));
    this.boxes.get("beast")?.querySelector(".guard-beast")?.replaceChildren(...this.inside(now, data));
  }
  /** Does something on the server and shows what it answers. */
  private act(name: Open, asked: Promise<Guard>, failed: string, done = ""): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.explain(name, undefined);
    void attempt(this.session, this.tell, asked.then((now) => { this.guard = now; if (done) this.tell(done); }), failed).finally(() => { this.isBusy = false; this.draw(); });
  }
  private put(name: Open, pet: number, place: number): void { this.act(name, guard.placeGuard(this.session, pet, place), "Chưa đặt được pet này."); }
  /** A place on the board. A press shows who may stand there. */
  private place(name: Open, place: number, now: Guard, x: number, y: number, title: string): HTMLElement {
    const pet = this.session.pets.get(now.pets.get(place) ?? 0);
    const press = slot(pet && petItem(pet), () => {
      const list = guard.guardsFor(place, now, this.all);
      this.explain(name, make("div", "choices-of train-pick", make("h3", "", title),
        ...(pet ? [make("div", "row", button("Bỏ chọn", "plain", () => this.act(name, guard.removeGuard(this.session, place), "Chưa gỡ được pet này.")))] : []), ...list.map((one) => petLine(one, false, () => this.put(name, idOf(one), place))),
        ...(list.length || pet ? [] : [make("p", "soft", "Bạn chưa có thần thú nào mang theo từ cấp 50 trở lên còn trống.")])), press);
    });
    if (pet) hint(press, () => petTip(pet)); else press.ariaLabel = `${title}: trống`;
    return at(press, x, y);
  }
  private guide(name: Open, words: string): HTMLElement {
    const press = button("Hướng dẫn", "pay", () => this.explain(name, make("div", "guard-guide", make("h3", "", "Hướng dẫn"), make("p", "", words)), press));
    return press;
  }
  private raise(name: Open, beast: number, now: Guard, data: GuardData): HTMLElement {
    const price = guard.priceOf(beast, now.levels[beast]!, data);
    const press = button("Thăng", "pay", () => {
      if (!price) return;
      const pay = (byGold: boolean): void => this.act(name, guard.raiseBeast(this.session, beast, byGold), "Chưa thăng cấp được.", `${BEASTS[beast]} đã lên cấp ${now.levels[beast]! + 1}.`);
      if (this.tokens(beast) >= price.tokens) return pay(false);
      this.explain(name, make("div", "ask", make("p", "", `Không đủ ${beast === HOLY ? "Chiến Thú Thủ Phù" : "Lệnh Bài Trung Thành"}, xác nhận dùng ${number.format(price.gold)} Vàng để thăng cấp ${BEASTS[beast]}?`),
        make("div", "row", button("Thôi", "plain", () => this.explain(name, undefined)), button("Đồng ý", "plain", () => pay(true)))), press);
    });
    press.disabled = !price || this.isBusy;
    return press;
  }
  private auto(beast: number, now: Guard, data: GuardData, left: number, top: number): HTMLElement {
    const isOff = this.isBusy || !guard.priceOf(beast, now.levels[beast]!, data);
    return autoPress([left, top, 50, 23], isOff, () => ({ session: this.session, tell: this.tell, over: this.boxes.get(beast === HOLY ? "board" : "beast")!, name: BEASTS[beast]!, rise: { kind: "guard", target: beast }, changed: (news) => { if (news.lvData) this.guard = guard.guardOf(news); this.draw(); } }));
  }
  private tokens(beast: number): number { return numberOf(this.session.self, beast === HOLY ? "petguardout" : "petguardin"); }
  private gains(beast: number, now: Guard, data: GuardData): readonly HTMLElement[] {
    return guard.gainsOf(beast, now, this.session.pets, data).map(({ name, amount }) => make("p", "", `${name} +${amount}`));
  }

  private board(now: Guard, data: GuardData): readonly HTMLElement[] {
    const isTall = this.boxes.get("board")!.style.width === `${TALL.width}px`;
    const level = now.levels[HOLY]!;
    const price = guard.priceOf(HOLY, level, data);
    const [x, y] = isTall ? [11, 520] : [413, 47];
    const beasts = RINGS.flatMap(([left, top], beast) => {
      const ring = at(picture(data.pictures[HOLY_PICTURE + level]), left, top, 65, 65);
      const name = at(make("span", "guard-name", beast === HOLY ? BEASTS[beast] : `${BEASTS[beast]} Lv${now.levels[beast]}`), left - 25, top - 17, 115);
      if (beast === HOLY) return [ring, name, this.place("board", beast, now, left + 15, top + 15, BEASTS[beast])];
      const inner = at(button("Hộ Vệ", "pay", () => this.enter(beast)), left + 5, top + 66, 55, 20);
      return [ring, name, this.place("board", beast, now, left + 15, top + 15, BEASTS[beast]!), inner];
    });
    const back = at(picture(data.pictures[0]), 11, 41, isTall ? 416 : 618, 460);
    back.classList.add("guard-back");
    return [back, at(this.guide("board", data.guides[0]!), 26, 52), ...beasts,
      at(make("p", "guard-lines", `Pháp Trận: Lv${level}\nTăng thêm ${guard.holyPercent(level)}% t.tính`), 26, 445, 150),
      at(make("p", "guard-lines", price ? `C.Thú T.Phù cần: ${number.format(price.tokens)}\nC.Thú T.Phù có: ${number.format(this.tokens(HOLY))}` : "Pháp Trận đã đạt cấp cao nhất"), 262, 437, 150), at(this.raise("board", HOLY, now, data), 305, 473, 55), this.auto(HOLY, now, data, 362, 473),
      ...this.bag(now, x, y), at(make("div", "well guard-gains", make("h3", "", `TT ${BEASTS[HOLY]}`), ...(now.pets.has(HOLY) ? this.gains(HOLY, now, data) : [make("p", "soft", "Chưa đặt pet vào Thánh Anh Thú!")])), isTall ? x + 208 : x, isTall ? y : y + 197, 210, isTall ? 250 : 256)];
  }
  /** The pets that still may stand somewhere. A press puts one on the first free beast. */
  private bag(now: Guard, x: number, y: number): readonly HTMLElement[] {
    const list = ofColour(guard.guardsFor(HOLY, now, this.all), this.colour);
    const pages = Math.max(1, Math.ceil(list.length / ON_PAGE));
    this.page = Math.min(Math.max(this.page, 0), pages - 1);
    const heads = colourTabs(() => this.colour, (colour) => { this.colour = colour; this.page = 0; this.draw(); }, 8.6);
    const places = Array.from({ length: ON_PAGE }, (_, index) => {
      const pet = list[this.page * ON_PAGE + index];
      const press = slot(pet && petItem(pet), () => {
        const free = BEASTS.findIndex((_, beast) => !now.pets.has(beast));
        if (pet && free >= 0) this.put("board", idOf(pet), free); else if (pet) this.tell("Năm vị trí đã có pet. Hãy bấm vào một vị trí để đổi.");
      });
      press.disabled = !pet;
      if (pet) hint(press, () => petTip(pet));
      return press;
    });
    this.pages.show(this.page, pages);
    return [at(heads, x, y), at(make("div", "well guard-bag", ...places), x, y + 21, 210, 170), at(this.pages.view, x + 30, y + 160)];
  }

  private enter(beast: number): void {
    this.beast = beast;
    this.open("beast", originalWindow(`Cường hóa Chiến Thú ${BEASTS[beast]}`, INNER, () => this.shut("beast"), make("div", "guard-beast")));
  }
  private inside(now: Guard, data: GuardData): readonly HTMLElement[] {
    const { beast } = this;
    const price = guard.priceOf(beast, now.levels[beast]!, data);
    const back = at(picture(data.pictures[1]), 9, 40, 512, 270);
    back.classList.add("guard-back");
    const guards = guard.guardPlaces(beast).flatMap((place, index) => {
      const pet = this.session.pets.get(now.pets.get(place) ?? 0);
      return [this.place("beast", place, now, 193, 74 + index * 43, `Hộ Vệ ${index + 1}`), at(make("p", "", pet ? `+${guard.GUARD_ADDS[rankOf(pet)]}% t.tính` : ""), 234, 84 + index * 43, 100)];
    });
    return [back, at(make("p", "guard-name", "Thần Thú Hộ Vệ"), 160, 54, 100), at(make("p", "guard-name", "Tăng"), 250, 54, 50), at(make("b", "guard-level", `Lv${now.levels[beast]}`), 44, 130, 90),
      at(make("p", "guard-lines", price ? `Lệnh Bài cần: ${number.format(price.tokens)}\nLệnh Bài có: ${number.format(this.tokens(beast))}` : "Đã đạt cấp cao nhất"), 28, 200, 150), at(this.guide("beast", data.guides[1]!), 40, 252), ...guards,
      at(make("div", "well guard-gains", make("h3", "", "Tăng hệ số"), ...this.gains(beast, now, data)), 342, 46, 170, 170), this.place("beast", beast, now, 410, 222, `Chiến Thú ${BEASTS[beast]}`), at(this.raise("beast", beast, now, data), 400, 268, 55), this.auto(beast, now, data, 458, 268)];
  }
}
