/** "Chiến Thú Hộ Vệ": the board with the five beasts and the pets that may stand there, and the window of one war beast with its five guards. */
import "./guardPanel.css";
import { numberOf } from "../game/hero.ts";
import * as guard from "../game/petGuard.ts";
import { BEASTS, HOLY, type Guard, type GuardData } from "../game/petGuard.ts";
import { idOf, inOrder, type Pet } from "../game/pets.ts";
import { rankOf } from "../game/petTraining.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, showRules } from "./ask.ts";
import { autoPress } from "./autoRise.ts";
import { dragged, liftedPet, pressed, takesPets } from "./carry.ts";
import { guardData } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { flourish, line, link, press, rule, tabsAt, told, type Spot } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { colourTabs, ofColour, petItem, type Colour } from "./petPick.ts";
import { petTip } from "./tips.ts";

const [WIDE, INNER] = [{ width: 640, height: 520 }, { width: 530, height: 330 }];
/** On an upright phone the pets and the numbers stand below the board. */
const TALL = { width: 438, height: 796 };
/** Where the ring of every beast stands on the board. */
const RINGS = [[180, 220], [180, 64], [333, 220], [180, 367], [28, 220]] as const;
/** The place inside a ring and the button "Hộ Vệ" below it. */
const PLACES: readonly (readonly [left: number, top: number])[] = [[195, 232], [195, 80], [348, 236], [195, 382], [43, 236]];
const ENTERS: typeof PLACES = [[0, 0], [188, 130], [342, 286], [188, 432], [35, 286]];
/** Where the five guards of a war beast stand, and the words beside them. */
const [GUARD_TOPS, ADD_TOPS, GAIN_TOPS] = [[77, 118, 160, 203, 247], [84, 127, 168, 209, 251], [89, 115, 137, 162]] as const;
const TAB_WIDTHS = [38, 24, 23, 23, 23, 25];
/** The parts of the magic circle: the picture, its middle beside the middle of the holy beast, and its size. The sign has a second picture that grows and fades. */
const CIRCLE = [["disc", 0, 0, 335, 336], ["wheel", 1, 1, 325, 328], ["star", -1, -5, 158, 154], ["sign", -6, -5, 63, 78], ["sign beat", -6, -5, 63, 78]] as const;
const MIDDLE = [213, 254] as const;
const [YELLOW, CYAN] = ["#f9f900", "#00ffff"] as const;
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

  private redraw(): void {
    const { guard: now, data } = this;
    if (!now || !data) return;
    this.boxes.get("board")?.querySelector(".guard-board")?.replaceChildren(...this.board(now, data));
    this.boxes.get("beast")?.querySelector(".guard-beast")?.replaceChildren(...this.inside(now, data));
  }
  /** Does something on the server and shows what it answers. */
  private act(asked: Promise<Guard>, failed: string, done = ""): void {
    if (this.isBusy) return;
    this.isBusy = true;
    void attempt(this.session, this.tell, asked.then((now) => { this.guard = now; if (done) this.tell(done); }), failed).finally(() => { this.isBusy = false; this.draw(); });
  }
  private put(pet: number, place: number): void { this.act(guard.placeGuard(this.session, pet, place), "Chưa đặt được pet này."); }
  /** A place on the board. A pet from the bag at the right is put down here; two quick presses take it out again. */
  private place(place: number, now: Guard, x: number, y: number, title: string): HTMLElement {
    const pet = this.session.pets.get(now.pets.get(place) ?? 0);
    const hole = slot(pet && petItem(pet), () => undefined);
    takesPets(hole, (id) => {
      if (guard.guardsFor(place, now, this.all).some((one) => idOf(one) === id)) this.put(id, place);
      else this.tell(this.all.some((one) => idOf(one) === id && guard.canGuard(one)) ? "Pet này đang đứng ở vị trí khác, hoặc vị trí này đã đủ pet cùng loại." : "Cấp độ mang theo của Hộ Vệ phải >=50");
    });
    if (pet) {
      hole.addEventListener("dblclick", () => this.act(guard.removeGuard(this.session, place), "Chưa gỡ được pet này."));
      hint(hole, () => petTip(pet));
    } else hole.ariaLabel = `${title}: trống`;
    return at(hole, x, y, 35, 35);
  }
  private guide(words: string, spot: Spot): HTMLElement { return link("Hướng dẫn", spot, () => showRules(this.ui, words, "Hướng dẫn")); }
  private raise(words: string, spot: Spot, beast: number, now: Guard, data: GuardData): HTMLElement {
    const price = guard.priceOf(beast, now.levels[beast]!, data);
    const raise = press(words, spot, "plain", () => {
      if (!price) return;
      const pay = (byGold: boolean): void => this.act(guard.raiseBeast(this.session, beast, byGold), "Chưa thăng cấp được.");
      if (this.tokens(beast) >= price.tokens) return pay(false);
      askBox(this.ui, "Thăng cấp", beast === HOLY ? `Không đủ Thủ Phù, xác nhận dùng ${price.gold} Vàng thăng cấp Pháp Trận này?` : `Lệnh Bài Trung Thành không đủ, xác nhận dùng ${price.gold} Vàng để thăng cấp ${BEASTS[beast]}?`, () => pay(true));
    });
    raise.disabled = !price || this.isBusy;
    return raise;
  }
  private auto(beast: number, now: Guard, data: GuardData, left: number, top: number): HTMLElement {
    const isOff = this.isBusy || !guard.priceOf(beast, now.levels[beast]!, data);
    return autoPress([left, top, 50, 23], isOff, () => ({ session: this.session, tell: this.tell, over: this.boxes.get(beast === HOLY ? "board" : "beast")!, name: BEASTS[beast]!, rise: { kind: "guard", target: beast }, changed: (news) => { if (news.lvData) this.guard = guard.guardOf(news); this.draw(); } }));
  }
  private tokens(beast: number): number { return numberOf(this.session.self, beast === HOLY ? "petguardout" : "petguardin"); }

  /** The magic circle under the holy beast. It turns and beats as in the original, in the colour of its level. */
  private circle(level: number): readonly HTMLElement[] {
    return CIRCLE.map(([part, x, y, width, height]) => {
      const drawn = Object.assign(make("img", `guard-circle ${part}`), { src: `/art/guard/${part.split(" ")[0]}${level}.svg`, alt: "" });
      return at(drawn, MIDDLE[0] + x - width / 2, MIDDLE[1] + y - height / 2, width, height);
    });
  }
  private board(now: Guard, data: GuardData): readonly HTMLElement[] {
    const isTall = this.boxes.get("board")!.style.width === `${TALL.width}px`;
    const level = now.levels[HOLY]!;
    const price = guard.priceOf(HOLY, level, data);
    const [bagX, bagY] = isTall ? [11, 510] : [413, 47];
    const [gainX, gainY] = isTall ? [221, 530] : [413, 240];
    const beasts = RINGS.flatMap(([left, top], beast) => {
      const parts = [at(picture(data.pictures[HOLY_PICTURE + level]), left, top, 65, 65), this.place(beast, now, ...PLACES[beast]!, BEASTS[beast]!)];
      return beast === HOLY ? parts : [...parts, press("Hộ Vệ", [...ENTERS[beast]!, 51, 23], "plain", () => this.enter(beast))];
    });
    const gains = guard.gainsOf(HOLY, now, this.session.pets, data).map(({ name, amount, most }) => `{${YELLOW.toUpperCase()}|${name} +}\n${amount}{#00FF00|/${most}}`).join("\n");
    return [at(make("div", "well"), 11, 37, isTall ? 416 : 620, 460), at(picture(data.pictures[0]), 14, 40, isTall ? 410 : 614, 453), ...this.circle(level),
      this.guide(data.guides[0]!, [26, 52, 87, 22]), ...beasts, ...(now.pets.has(HOLY) ? [] : [line("Chưa đặt pet vào Thánh Anh Thú!", [137, 290, 200, 20], { color: "#ff0000" })]),
      at(make("div", "well"), 26, 416, 149, 60), line("Cấp", [25, 425, 65, 20], { color: YELLOW, align: "right" }), line(`Lv${level}`, [91, 425, 84, 20], { color: CYAN }),
      line("Gia tăng", [25, 445, 65, 20], { color: YELLOW, align: "right" }), line(`+${guard.holyPercent(level)}% t.tính`, [91, 446, 90, 20], { color: CYAN }),
      line("Thăng cấp", [299, 405, 65, 20], { color: YELLOW, align: "right" }), line("C.Thú T.Phù cần:", [261, 425, 105, 20], { align: "center" }), line(String(price?.tokens ?? 0), [355, 425, 80, 20]),
      line("C.Thú T.Phù có:", [260, 445, 105, 20], { color: CYAN, align: "center" }), line(String(this.tokens(HOLY)), [355, 445, 78, 20], { color: CYAN }),
      this.raise("Thăng", [305, 465, 51, 23], HOLY, now, data), this.auto(HOLY, now, data, 359, 465), ...this.bag(now, bagX, bagY),
      at(make("div", "well"), gainX, gainY, isTall ? 206 : 210, 250), flourish([gainX + 10, gainY + 9, 190, 15]), line("TT Thánh Anh Thú", [gainX + 29, gainY + 8, 153, 20], { color: YELLOW, align: "center" }), rule(gainX + 21, gainY + 33, 170), told(gains, [gainX + 14, gainY + 43, 181, 200])];
  }
  /** The pets that still may stand somewhere. A press lifts one, two quick ones put it on the first free beast. */
  private bag(now: Guard, x: number, y: number): readonly HTMLElement[] {
    const list = ofColour(guard.guardsFor(HOLY, now, this.all), this.colour);
    const pages = Math.max(1, Math.ceil(list.length / ON_PAGE));
    this.page = Math.min(Math.max(this.page, 0), pages - 1);
    const heads = colourTabs(() => this.colour, (colour) => { this.colour = colour; this.page = 0; this.draw(); }, "Tất cả");
    const places = Array.from({ length: ON_PAGE }, (_, index) => {
      const pet = list[this.page * ON_PAGE + index];
      if (!pet) return slot(undefined);
      const [item, place] = [petItem(pet), liftedPet(idOf(pet))];
      const press = slot(item, () => pressed({ place, picture: item.picture }, () => {
        const free = BEASTS.findIndex((_, beast) => !now.pets.has(beast));
        if (free >= 0) this.put(idOf(pet), free); else this.tell("Năm vị trí đã có pet. Hãy kéo pet vào vị trí muốn đổi.");
      }));
      dragged(press, place);
      return hint(press, () => petTip(pet));
    });
    this.pages.show(this.page, pages);
    return [at(make("div", "well"), x, y + 20, 210, 170), tabsAt(heads, x + 9, y, TAB_WIDTHS), ...places.map((one, index) => at(one, x + 13 + (index % 5) * 38, y + 33 + Math.floor(index / 5) * 39, 35, 35)), at(this.pages.view, x + 30, y + 160, 150, 23)];
  }

  private enter(beast: number): void {
    this.beast = beast;
    this.open("beast", originalWindow("Cường hóa Chiến Thú", INNER, () => this.shut("beast"), make("div", "guard-beast")));
  }
  private inside(now: Guard, data: GuardData): readonly HTMLElement[] {
    const { beast } = this;
    const price = guard.priceOf(beast, now.levels[beast]!, data);
    const guards = guard.guardPlaces(beast).flatMap((place, index) => {
      const pet = this.session.pets.get(now.pets.get(place) ?? 0);
      const adds = pet ? [line(`Tăng hệ số +${guard.GUARD_ADDS[rankOf(pet)]}%`, [233, ADD_TOPS[index]!, 108, 20])] : [];
      if (pet) adds[0]!.dataset.quality = petItem(pet).quality;
      return [this.place(place, now, 193, GUARD_TOPS[index]!, `Hộ Vệ ${index + 1}`), ...adds];
    });
    const gains = guard.gainsOf(beast, now, this.session.pets, data).map(({ name, amount }, index) => line(`${name} +${amount}`, [352, GAIN_TOPS[index]!, 150, 20]));
    return [at(picture(data.pictures[1]), 9, 40, 510, 270), at(make("div", "well"), 9, 40, 510, 270), at(make("div", "well"), 18, 46, 320, 250), at(make("div", "well"), 342, 46, 170, 250),
      line(BEASTS[beast]!, [22, 53, 135, 20], { color: YELLOW }), this.place(beast, now, 78, 104, BEASTS[beast]!), line(`Lv${now.levels[beast]}`, [63, 157, 66, 20], { color: YELLOW, align: "center" }),
      this.raise("Cường hóa", [71, 177, 66, 23], beast, now, data), this.auto(beast, now, data, 139, 177), line("Lệnh Bài cần", [30, 206, 99, 20], { align: "center" }), line(String(price?.tokens ?? 0), [134, 206, 80, 20]),
      line("Lệnh Bài có", [29, 229, 96, 20], { color: CYAN, align: "center" }), line(String(this.tokens(beast)), [134, 229, 80, 20], { color: CYAN }), this.guide(data.guides[1]!, [40, 251, 106, 22]),
      line("Thần Thú Hộ Vệ", [145, 56, 106, 20], { color: YELLOW, align: "right" }), line("Tăng", [203, 56, 106, 20], { color: YELLOW, align: "right" }), ...guards,
      flourish([352, 55, 150, 15]), line(`${BEASTS[beast]} Tăng`, [376, 54, 103, 20], { color: YELLOW, align: "center" }), rule(352, 79, 150), ...gains];
  }
}
