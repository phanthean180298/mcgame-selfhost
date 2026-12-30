/** Numbers in the places of the original windows, and the five basic ones with buttons to give out free points. The character and the pets share them. */
import "./points.css";
import { NO_DRAFT, numberOf, plan, spent, type Draft, type Point } from "../game/hero.ts";
import type { Dict } from "../game/battle.ts";
import { make, wordsOf } from "./dom.ts";
import { button } from "./frame.ts";
import type { Detail } from "./detailRows.ts";
import { fill, line as words, shown } from "./exact.ts";
import { hint } from "./hover.ts";
import { at, tick } from "./original.ts";

const NAMES: Readonly<Record<Point, string>> = { Strength: "Lực", Agility: "Xảo", Stamina: "Nhẫn", Intelligence: "Trí", Energy: "Thần" };
/** The original has Stamina before Agility. */
const ORDER: readonly Point[] = ["Strength", "Stamina", "Agility", "Intelligence", "Energy"];
const ROW = 18;
const TEN = 10;

/** What the original tells about the five numbers. */
const TOLD: Readonly<Record<Point, string>> = {
  Strength: "Lực： Tăng tấn công và chính xác vật lý", Agility: "Xảo: Chủ yếu tăng tốc độ, đồng thời tăng một ít tỷ lệ né tránh và tỷ lệ chính xác", Stamina: "Nhẫn: Chủ yếu tăng điểm HP, đồng thời tăng phòng ngự vật lý",
  Intelligence: "Trí: Chủ yếu tăng cao sát thương ma pháp, đồng thời tăng giới hạn MP, phòng ngự ma pháp", Energy: "Thần: Chủ yếu tăng chính xác buff và kháng debuff, đồng thời tăng một ít phòng ngự ma pháp",
};

/** One name of the original with its number in the middle of a field beside it. */
export function line(name: string, value: string, [x, y]: readonly [number, number], [from, width]: readonly [number, number], size = 12): readonly HTMLElement[] {
  const field = shown([from, y, width, ROW]);
  fill(field, value, width - 6);
  return [Object.assign(words(name, [x, y, from - x, ROW], { size }), { className: "line left name" }), field];
}

/** Where the parts of the points stand. The rows are those of the five numbers and of the points left. What is about to be given stands in a field of its own, or as plain words. */
export interface PointPlaces { readonly name: number; readonly value: readonly [number, number]; readonly more: readonly [number, number]; readonly inField: boolean; readonly add: number; readonly less: number; readonly rows: readonly number[]; readonly ten: readonly [number, number]; readonly give: readonly [left: number, top: number, width: number] }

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
    const give = button("OK", "pay", () => {
      give.disabled = true;
      this.give(this.draft).then(() => { this.draft = NO_DRAFT; this.draw(); }).catch((error: unknown) => { give.disabled = false; this.tell(wordsOf(error)); });
    });
    give.classList.add("small");
    Object.assign(give, { disabled: left === free, ariaLabel: "Cộng điểm" });
    const ten = tick("*10", this.byTen, () => { this.byTen = !this.byTen; this.draw(); });
    ten.title = "Lấy 10 làm đơn vị +/- điểm số.";
    this.box.replaceChildren(...ORDER.flatMap((name, index) => this.line(name, places.rows[index]!, free, left)),
      ...line("Điểm", String(left), [places.name, places.rows[ORDER.length]!], [places.value[0], 35]), at(ten, ...places.ten), at(give, ...places.give, 19));
  }
  private line(name: Point, y: number, free: number, left: number): readonly HTMLElement[] {
    const { places } = this;
    const more = this.draft[name];
    const [head, field] = line(NAMES[name], String(numberOf(this.about, `final${name}`)), [places.name, y], places.value);
    const given = places.inField ? shown([places.more[0], y, places.more[1], ROW], "left") : at(make("b", "more"), places.more[0], y, places.more[1], ROW);
    fill(given, more > 0 ? String(more) : "", places.more[1]);
    for (const part of [head!, field!]) hint(part, TOLD[name]);
    return [head!, field!, given, at(this.change(name, 1, left === 0, free), places.add, y - 0.5), at(this.change(name, -1, more === 0, free), places.less, y - 0.5)];
  }
  private change(name: Point, step: 1 | -1, off: boolean, free: number): HTMLElement {
    const key = `${name}${step}`;
    const press = Object.assign(make("button", step > 0 ? "plus" : "plus less"), { type: "button" as const });
    press.addEventListener("click", () => {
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
export const nowAndMost = (about: Dict, now: string, most: string): string => `${numberOf(about, now)}/${numberOf(about, most)}`;
export const NUMBERS: readonly (readonly [key: string, name: string, long: string])[] = [
  ["finalAttack", "Công", "Công vật lý"], ["finalMAttack", "C.ma", "Công ma pháp"], ["finalDefence", "Thủ", "Thủ vật lý"], ["finalMDefence", "T.ma", "Thủ ma pháp"],
  ["finalHit", "C.xác", "Chính xác"], ["finalDodge", "Né", "Né tránh"], ["finalSpeed", "Tốc", "Tốc độ"], ["finalCritical", "Bạo", "Bạo kích"],
];
/** The eight fighting numbers from top to bottom. */
export const fightNumbers = (about: Dict, x: number, rows: readonly number[], value: readonly [number, number], size = 12): readonly HTMLElement[] =>
  NUMBERS.flatMap(([key, , long], index) => { const [head, field] = line(long, String(numberOf(about, key)), [x, rows[index]!], value, size); head!.title = long; field!.ariaLabel = long; return [head!, field!]; });

const PERCENT = new Set(["finalReduceHurt1", "finalReduceHurt2", "finalEnhPhyHurt", "finalEnhMagicHurt", "finalPraDef", "finalPraMagDef", "finalCriticalDamage"]);
/** The rare numbers in the two columns of the original: fourteen in the first, the others in the second one. */
const [IN_COLUMN, COLUMN, NAME_WIDE, VALUE_AT, VALUE_WIDE] = [14, 141, 55, 56, 73] as const;
export const details = (about: Dict, all: readonly Detail[], step: number): HTMLElement => make("div", "details", ...all.flatMap(([key, name, told], index) => {
  const [x, y] = [Math.floor(index / IN_COLUMN) * COLUMN, (index % IN_COLUMN) * step];
  const value = shown([x + VALUE_AT, y, VALUE_WIDE, 20]);
  value.textContent = `${(Number(about[key] ?? 0) || 0).toFixed(2)}${PERCENT.has(key) ? "%" : ""}`;
  return [hint(words(name, [x, y, NAME_WIDE, 20]), told), value];
}));
