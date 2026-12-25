/** Numbers in the places of the original windows, and the five basic ones with buttons to give out free points. The character and the pets share them. */
import "./points.css";
import { NO_DRAFT, numberOf, plan, spent, type Draft, type Point } from "../game/hero.ts";
import type { Dict } from "../game/battle.ts";
import { number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button } from "./frame.ts";
import { at, tick } from "./original.ts";

const NAMES: Readonly<Record<Point, string>> = { Strength: "Lực", Agility: "Xảo", Stamina: "Nhẫn", Intelligence: "Trí", Energy: "Thần" };
/** The original has Stamina before Agility. */
const ORDER: readonly Point[] = ["Strength", "Stamina", "Agility", "Intelligence", "Energy"];
const ROW = 18;
const TEN = 10;

/** One name of the original with its number in a field beside it. */
export const line = (name: string, words: string, [x, y]: readonly [number, number], [from, width]: readonly [number, number]): readonly HTMLElement[] =>
  [at(make("span", "name", name), x, y, from - x - 2, ROW), at(make("b", "field", words), from, y, width, ROW)];

/** Where the parts of the points stand. The rows are those of the five numbers and of the points left. */
export interface PointPlaces { readonly name: number; readonly value: readonly [number, number]; readonly more: number; readonly add: number; readonly less: number; readonly rows: readonly number[]; readonly ten: readonly [number, number]; readonly give: readonly [number, number] }

export class Points {
  readonly box = make("div", "points");
  private draft: Draft = NO_DRAFT;
  private about: Dict = {};
  private byTen = false;
  constructor(private readonly places: PointPlaces, private readonly give: (draft: Draft) => Promise<unknown>, private readonly tell: (words: string) => void) {}

  /** Shows someone else, so the plan starts again. */
  reset(about: Dict): void {
    this.draft = NO_DRAFT;
    this.draw(about);
  }
  draw(about = this.about): void {
    this.about = about;
    const { places } = this;
    const free = numberOf(about, "lastPoint");
    /** The points may have changed while the plan was made. */
    if (spent(this.draft) > free) this.draft = NO_DRAFT;
    const left = free - spent(this.draft);
    const give = button("OK", "plain", () => {
      give.disabled = true;
      this.give(this.draft).then(() => { this.draft = NO_DRAFT; this.draw(); }).catch((error: unknown) => { give.disabled = false; this.tell(wordsOf(error)); });
    });
    give.classList.add("small");
    Object.assign(give, { disabled: left === free, ariaLabel: "Cộng điểm" });
    const ten = tick("x10", this.byTen, () => { this.byTen = !this.byTen; this.draw(); });
    ten.title = "Mỗi lần bấm cộng hoặc bớt 10 điểm";
    this.box.replaceChildren(...ORDER.flatMap((name, index) => this.line(name, places.rows[index]!, free, left)),
      ...line("Điểm", String(left), [places.name, places.rows[ORDER.length]!], [places.value[0], 35]), ...(free > 0 ? [at(ten, ...places.ten), at(give, ...places.give, 40, 19)] : []));
  }
  private line(name: Point, y: number, free: number, left: number): readonly HTMLElement[] {
    const { places } = this;
    const more = this.draft[name];
    return [...line(NAMES[name], number.format(numberOf(this.about, `final${name}`)), [places.name, y], places.value), ...(more > 0 ? [at(make("b", "more", `+${more}`), places.more, y, places.add - places.more, ROW)] : []),
      ...(free > 0 ? [at(this.change(name, 1, left === 0, free), places.add, y - 1), at(this.change(name, -1, more === 0, free), places.less, y - 1)] : [])];
  }
  private change(name: Point, step: 1 | -1, off: boolean, free: number): HTMLElement {
    const key = `${name}${step}`;
    const press = button(step > 0 ? "+" : "−", "plain", () => {
      for (let times = this.byTen ? TEN : 1; times > 0; times -= 1) this.draft = plan(this.draft, name, step, free);
      this.draw();
      this.box.querySelector<HTMLElement>(`[data-change="${key}"]:enabled`)?.focus();
    });
    Object.assign(press, { ariaLabel: `${step > 0 ? "Thêm" : "Bớt"} ${NAMES[name]}`, disabled: off });
    press.dataset.change = key;
    return press;
  }
}
/** Now and at most, such as 90/120. */
export const nowAndMost = (about: Dict, now: string, most: string): string => `${number.format(numberOf(about, now))}/${number.format(numberOf(about, most))}`;
export const NUMBERS: readonly (readonly [key: string, name: string, long: string])[] = [
  ["finalAttack", "Công", "Công vật lý"], ["finalMAttack", "C.ma", "Công ma pháp"], ["finalDefence", "Thủ", "Thủ vật lý"], ["finalMDefence", "T.ma", "Thủ ma pháp"],
  ["finalHit", "C.xác", "Chính xác"], ["finalDodge", "Né", "Né tránh"], ["finalSpeed", "Tốc", "Tốc độ"], ["finalCritical", "Bạo", "Bạo kích"],
];
/** The eight fighting numbers from top to bottom. */
export const fightNumbers = (about: Dict, x: number, rows: readonly number[], value: readonly [number, number]): readonly HTMLElement[] =>
  NUMBERS.flatMap(([key, name, long], index) => { const [head, field] = line(name, number.format(numberOf(about, key)), [x, rows[index]!], value); head!.title = long; field!.ariaLabel = long; return [head!, field!]; });

/** The rare numbers, in the two columns of the original. */
const DETAILS: readonly (readonly [key: string, name: string])[] = [
  ["finalCombo", "Liên kích"], ["finalCounter", "Phản kích"], ["finalRebornRate", "Miễn tử"], ["finalBreakReborn", "Phá miễn tử"], ["finalDefy", "Xuyên phòng"], ["finalResiDefy", "Kháng xuyên"], ["finalResiCritical", "Kháng bạo"], ["finalCriticalDamage", "Tỉ lệ bạo"],
  ["finalReduceHurt1", "Miễn STVL"], ["finalReduceHurt2", "Miễn STMP"], ["finalEnhPhyHurt", "Tăng STVL"], ["finalEnhMagicHurt", "Tăng STMP"], ["finalPraDef", "Giảm STVL"], ["finalPraMagDef", "Giảm STMP"],
  ["finalDizzy", "Choáng"], ["finalConfusion", "Hỗn loạn"], ["finalLight", "Hóa thạch"], ["finalSleep", "Hôn mê"], ["finalPoison", "Trúng độc"], ["finalRage", "Trào phúng"],
  ["finalResiDizzy", "K.choáng"], ["finalResiConfusion", "K.hỗn loạn"], ["finalResiLight", "K.hóa thạch"], ["finalResiSleep", "K.hôn mê"], ["finalResiPoison", "K.trúng độc"], ["finalResiRage", "K.trào phúng"],
];
const PERCENT = new Set(["finalReduceHurt1", "finalReduceHurt2", "finalEnhPhyHurt", "finalEnhMagicHurt", "finalPraDef", "finalPraMagDef", "finalCriticalDamage"]);
export const details = (about: Dict): HTMLElement => make("div", "details", ...DETAILS.map(([key, name]) =>
  make("p", "", make("span", "", name), make("b", "field", `${(Number(about[key] ?? 0) || 0).toFixed(2)}${PERCENT.has(key) ? "%" : ""}`))));
