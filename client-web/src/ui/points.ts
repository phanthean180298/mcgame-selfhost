/** The five basic numbers with buttons to give out free points. The character and the pets share it. */
import "./points.css";
import { NO_DRAFT, numberOf, plan, POINTS, spent, type Draft, type Point } from "../game/hero.ts";
import type { Dict } from "../game/battle.ts";
import { number, part } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button } from "./frame.ts";

const NAMES: Readonly<Record<Point, string>> = { Strength: "Lực", Agility: "Xảo", Stamina: "Nhẫn", Intelligence: "Trí", Energy: "Thần" };

export class Points {
  readonly box = make("div", "points");
  private draft: Draft = NO_DRAFT;
  private about: Dict = {};
  constructor(private readonly give: (draft: Draft) => Promise<unknown>, private readonly tell: (words: string) => void) {}

  /** Shows someone else, so the plan starts again. */
  reset(about: Dict): void {
    this.draft = NO_DRAFT;
    this.draw(about);
  }
  draw(about = this.about): void {
    this.about = about;
    const free = numberOf(about, "lastPoint");
    /** The points may have changed while the plan was made. */
    if (spent(this.draft) > free) this.draft = NO_DRAFT;
    const left = free - spent(this.draft);
    const give = button("Cộng điểm", "main", () => {
      give.disabled = true;
      this.give(this.draft).then(() => { this.draft = NO_DRAFT; this.draw(); }).catch((error: unknown) => { give.disabled = false; this.tell(wordsOf(error)); });
    });
    give.disabled = left === free;
    const rest = make("p", "", make("span", "", "Điểm còn lại"), make("b", "", String(left)));
    this.box.replaceChildren(part("Tiềm năng", ...POINTS.map((name) => this.line(name, free, left)), rest, ...(free > 0 ? [make("div", "row", give)] : [])));
  }
  private line(name: Point, free: number, left: number): HTMLElement {
    const more = this.draft[name];
    const words = make("b", more > 0 ? "more" : "", `${number.format(numberOf(this.about, `final${name}`))}${more > 0 ? ` +${more}` : ""}`);
    return make("p", "", make("span", "", NAMES[name]), words, ...(free > 0 ? [this.change(name, -1, more === 0, free), this.change(name, 1, left === 0, free)] : []));
  }
  private change(name: Point, step: 1 | -1, off: boolean, free: number): HTMLElement {
    const key = `${name}${step}`;
    const press = button(step > 0 ? "+" : "−", "plain", () => {
      this.draft = plan(this.draft, name, step, free);
      this.draw();
      this.box.querySelector<HTMLElement>(`[data-change="${key}"]:enabled`)?.focus();
    });
    Object.assign(press, { ariaLabel: `${step > 0 ? "Thêm" : "Bớt"} ${NAMES[name]}`, disabled: off });
    press.dataset.change = key;
    return press;
  }
}
/** Lines of a name and a number. */
export const numbersPart = (title: string, lines: readonly (readonly [name: string, words: string])[]): HTMLElement =>
  part(title, ...lines.map(([name, words]) => make("p", "", make("span", "", name), make("b", "", words))));
/** Now and at most, such as 90 / 120. */
export const nowAndMost = (about: Dict, now: string, most: string): string => `${number.format(numberOf(about, now))} / ${number.format(numberOf(about, most))}`;
export const NUMBERS: readonly (readonly [key: string, name: string])[] = [
  ["finalAttack", "Công vật lý"], ["finalMAttack", "Công ma pháp"], ["finalDefence", "Thủ vật lý"], ["finalMDefence", "Thủ ma pháp"],
  ["finalHit", "Chính xác"], ["finalDodge", "Né tránh"], ["finalSpeed", "Tốc độ"], ["finalCritical", "Bạo kích"],
];
export const fightNumbers = (about: Dict): HTMLElement => numbersPart("Chỉ số", [
  ["HP", nowAndMost(about, "currentHp", "finalHp")], ["MP", nowAndMost(about, "currentMp", "finalMp")], ...NUMBERS.map(([key, name]) => [name, number.format(numberOf(about, key))] as const),
]);
