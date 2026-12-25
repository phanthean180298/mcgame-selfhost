/** The character window: what is worn, the numbers it gives, and the points still to give out. */
import "./heroPanel.css";
import { costOf, NO_DRAFT, numberOf, plan, POINTS, spent, type Draft, type Point } from "../game/hero.ts";
import { lying, Places } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { portraitOf } from "../world/look.ts";
import { levels, number, part } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button, panel, slot, tabs } from "./frame.ts";
import { explain, see, type Seen } from "./itemView.ts";

type Spot = readonly [place: number, name: string, column: number, row: number];
/** The places stand around the figure as in the original window. */
const WORN: readonly Spot[] = [
  [1, "Mũ", 1, 1], [4, "Áo", 1, 2], [2, "Đai", 1, 3], [5, "Quần", 1, 4], [6, "Trang sức", 1, 5],
  [21, "Thời trang", 2, 3], [3, "Vũ khí", 2, 4], [14, "Phi hành", 2, 5],
  [22, "Cánh", 4, 3], [7, "Hộ thủ", 4, 4], [13, "Găng thu thập", 4, 5],
  [8, "Dây chuyền", 5, 1], [10, "Hộ vai", 5, 2], [9, "Nhẫn", 5, 3], [12, "Giày", 5, 4], [11, "Trang sức", 5, 5],
];
const ARTIFACTS: readonly Spot[] = [[16, "TK phụ", 2, 1], [17, "TK phụ", 4, 1], [15, "TK chính", 3, 3], [20, "TK phụ", 1, 4], [18, "TK phụ", 5, 4], [19, "TK phụ", 3, 5]];
const NUMBERS: readonly (readonly [key: string, name: string])[] = [
  ["finalAttack", "Công vật lý"], ["finalMAttack", "Công ma pháp"], ["finalDefence", "Thủ vật lý"], ["finalMDefence", "Thủ ma pháp"],
  ["finalHit", "Chính xác"], ["finalDodge", "Né tránh"], ["finalSpeed", "Tốc độ"], ["finalCritical", "Bạo kích"],
];
const POINT_NAMES: Readonly<Record<Point, string>> = { Strength: "Lực", Stamina: "Nhẫn", Agility: "Xảo", Intelligence: "Trí", Energy: "Thần" };
const CLASSES = ["", "Chiến Binh", "Nhạc Công", "Danh Y", "Xạ Thủ", "Thợ Săn", "Hiệp Sĩ"];
const WOMAN = 1;

export class HeroPanel {
  private box: HTMLElement | undefined;
  private readonly who = make("div", "hero-who");
  private readonly worn = make("div", "worn well");
  private readonly artifacts = make("div", "worn well");
  private readonly about = make("div", "hero-item");
  private readonly numbers = make("div", "hero-numbers");
  private readonly points = make("div", "hero-points");
  private draft: Draft = NO_DRAFT;
  private chosen = 0;
  private turn = 0;
  private readonly drawSelf = (): void => { this.tellWho(); this.tellNumbers(); this.tellPoints(); };
  private readonly drawThings = (): void => { void this.tellWorn().catch((error: unknown) => this.tell(wordsOf(error))); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly portrait: string, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    const left = make("div", "hero-left", this.who, tabs([{ name: "Trang bị", body: this.worn }, { name: "Thần khí", body: this.artifacts }]), this.about);
    this.box = panel("Nhân vật", () => this.close(), make("div", "hero-body", left, make("div", "hero-right", this.numbers, this.points)));
    this.box.classList.add("person", "window");
    this.ui.append(this.box);
    [this.draft, this.chosen] = [NO_DRAFT, 0];
    this.session.selfChanged.add(this.drawSelf);
    this.session.thingsChanged.add(this.drawThings);
    this.drawSelf();
    this.drawThings();
    this.box.querySelector<HTMLElement>(".close")!.focus({ preventScroll: true });
  }
  close(): void {
    this.turn += 1;
    this.session.selfChanged.delete(this.drawSelf);
    this.session.thingsChanged.delete(this.drawThings);
    this.box?.remove();
    this.box = undefined;
  }

  private tellWho(): void {
    const { self } = this.session;
    const face = Object.assign(make("img"), { src: portraitOf(this.portrait) ?? "", alt: "", width: 60, height: 60 });
    const exp = make("p", "soft");
    const up = make("div", "hero-up");
    this.who.replaceChildren(face, make("div", "", make("h3", "", String(self.name ?? "")),
      make("p", "", `Cấp ${numberOf(self, "level")} · ${CLASSES[numberOf(self, "classId")] ?? ""} · ${numberOf(self, "gender") === WOMAN ? "Nữ" : "Nam"}`), exp), up);
    levels().then((all) => {
      const [have, cost] = [numberOf(self, "expSkill"), costOf(all, numberOf(self, "level"))];
      exp.textContent = `Kinh nghiệm: ${number.format(have)}${cost ? ` / ${number.format(cost)}` : ""}`;
      if (cost && have >= cost) up.append(button("Thăng cấp", "plain", () => this.askSecond(up)));
    }).catch((error: unknown) => { exp.textContent = wordsOf(error); });
  }
  /** Going up a level is asked for with the second password, as in the original. */
  private askSecond(up: HTMLElement): void {
    const word = Object.assign(make("input", "field"), { type: "password", placeholder: "Mật khẩu cấp 2", ariaLabel: "Mật khẩu cấp 2", autocomplete: "off" });
    const form = make("form", "row", word, Object.assign(button("Đồng ý", "main", () => undefined), { type: "submit" }));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!word.value) return;
      form.inert = true;
      this.session.levelUp(word.value).then((done) => { this.tell(done ? "Đã thăng cấp." : "Chưa thăng cấp được. Hãy xem lại mật khẩu cấp 2."); form.inert = false; })
        .catch((error: unknown) => { form.inert = false; this.tell(wordsOf(error)); });
    });
    up.replaceChildren(form);
    word.focus();
  }

  private async tellWorn(): Promise<void> {
    const turn = ++this.turn;
    const seen = new Map((await Promise.all([...lying(this.session.things, Places.worn).values()].map(see))).map((one) => [one.thing.place, one]));
    if (turn !== this.turn) return;
    const fill = (box: HTMLElement, spots: readonly Spot[], ...rest: readonly Node[]): void => box.replaceChildren(...rest, ...spots.map((spot) => this.place(spot, seen)));
    fill(this.worn, WORN, Object.assign(make("img", "hero-face"), { src: portraitOf(this.portrait) ?? "", alt: "" }));
    fill(this.artifacts, ARTIFACTS);
    const one = seen.get(this.chosen);
    this.about.replaceChildren(...(one ? [explain(one, this.offButton(one))] : []));
  }
  private place([place, name, column, row]: Spot, seen: ReadonlyMap<number, Seen>): HTMLElement {
    const one = seen.get(place);
    const element = slot(one?.item, one && (() => { this.chosen = this.chosen === place ? 0 : place; this.drawThings(); }));
    if (!one) { element.ariaLabel = `${name}: trống`; element.append(make("span", "", name)); }
    element.ariaPressed = one ? String(this.chosen === place) : null;
    element.style.gridArea = `${row} / ${column}`;
    return element;
  }
  private offButton({ thing, item }: Seen): HTMLElement {
    const off = button("Tháo ra", "plain", () => {
      off.disabled = true;
      this.session.takeOff(thing.id).then(() => this.tell(`Đã tháo ${item.name}.`)).catch((error: unknown) => { off.disabled = false; this.tell(wordsOf(error)); });
    });
    return off;
  }

  private tellNumbers(): void {
    const { self } = this.session;
    const line = (name: string, words: string): HTMLElement => make("p", "", make("span", "", name), make("b", "", words));
    const bar = (name: string, now: string, most: string): HTMLElement => line(name, `${number.format(numberOf(self, now))} / ${number.format(numberOf(self, most))}`);
    this.numbers.replaceChildren(part("Chỉ số", bar("HP", "currentHp", "finalHp"), bar("MP", "currentMp", "finalMp"), ...NUMBERS.map(([key, name]) => line(name, number.format(numberOf(self, key))))));
  }
  private tellPoints(): void {
    const free = numberOf(this.session.self, "lastPoint");
    /** The points may have changed while the plan was made. */
    if (spent(this.draft) > free) this.draft = NO_DRAFT;
    const left = free - spent(this.draft);
    const lines = POINTS.map((name) => {
      const more = this.draft[name];
      const change = (step: number, sign: string, words: string, off: boolean): HTMLElement => {
        const press = button(sign, "plain", () => { this.draft = plan(this.draft, name, step, free); this.tellPoints(); this.points.querySelector<HTMLElement>(`[data-change="${name}${step}"]:enabled`)?.focus(); });
        Object.assign(press, { ariaLabel: `${words} ${POINT_NAMES[name]}`, disabled: off });
        press.dataset.change = `${name}${step}`;
        return press;
      };
      return make("p", "", make("span", "", POINT_NAMES[name]), make("b", more > 0 ? "more" : "", `${number.format(numberOf(this.session.self, `final${name}`))}${more > 0 ? ` +${more}` : ""}`),
        ...(free > 0 ? [change(-1, "−", "Bớt", more === 0), change(1, "+", "Thêm", left === 0)] : []));
    });
    const give = button("Cộng điểm", "main", () => {
      give.disabled = true;
      this.session.givePoints(this.draft).then(() => { this.draft = NO_DRAFT; this.tellPoints(); }).catch((error: unknown) => { give.disabled = false; this.tell(wordsOf(error)); });
    });
    give.disabled = left === free;
    this.points.replaceChildren(part("Tiềm năng", ...lines, make("p", "", make("span", "", "Điểm còn lại"), make("b", "", String(left))), ...(free > 0 ? [make("div", "row", give)] : [])));
  }
}
