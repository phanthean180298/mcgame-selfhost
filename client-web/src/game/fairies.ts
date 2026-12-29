/** The fairies that guard a player: their numbers, feeding, growth, skills and looks. Worked out as in the original. */
import { dict, listOf, type Dict } from "./battle.ts";
import type { Session } from "./session.ts";
import type { Value } from "../net/channel.ts";

export interface FairyData {
  readonly kinds: Readonly<Record<string, readonly [name: string, look: string, hue: number]>>;
  /** What fills them, and the books for them with the growth level each one asks for. */
  readonly food: readonly number[]; readonly books: Readonly<Record<string, number>>;
  readonly levels: readonly number[]; readonly growth: readonly number[]; readonly guides: readonly string[];
}
export const [LEAST_LEVEL, MOST_LEVEL, MOST_GROWTH, FULL] = [80, 20, 50, 10_000];
export const [SKILL_PLACES, LISTS, IN_LIST] = [20, 3, 5];
export const UP_BOOK = 3583;
export const FRUITS = [3390, 3391, 3392] as const;
export const LOOK_COST = 550;
export const QUALITIES = ["Bình thường", "Tốt", "Ưu Tú", "Kiệt Xuất", "Hoàn mỹ"] as const;
export const POINTS = [["ste", "Lực"], ["sta", "Nhẫn"], ["agi", "Xảo"], ["inte", "Trí"], ["ener", "Thần"]] as const;
export type Point = (typeof POINTS)[number][0];
/** Each way to raise growth: silver, gold, and gold for twenty at once. */
export const CARES = [{ name: "Bình thường", cost: 100_000, coin: "bạc", times: 1 }, { name: "Cường hóa", cost: 39, coin: "vàng", times: 1 }, { name: "Cao cấp", cost: 780, coin: "vàng", times: 20 }] as const;

/** The three lists of active skills. A place without a skill holds 0. */
export interface Order { readonly lists: readonly (readonly number[])[]; readonly used: number }
export interface Fairy {
  readonly id: number; readonly kind: number; readonly name: string; readonly exp: number; readonly growth: number; readonly food: number;
  readonly points: Readonly<Record<Point, readonly [base: number, more: number]>>;
  readonly bound: boolean; readonly guards: boolean;
  /** How often it may still be raised and eat fruit today. */
  readonly cares: number; readonly fruits: number;
  readonly skills: readonly number[]; readonly order: Order;
}
const whole = (value: Value | undefined): number => Number(value ?? 0) || 0;
export function orderOf(value: Value | undefined): Order {
  const all = dict(value);
  const lists = Array.from({ length: LISTS }, (_, list) => Array.from({ length: IN_LIST }, (_, place) => Math.max(0, whole(dict(all[list])[`c${place}`]))));
  const used = all.select === undefined ? -1 : whole(all.select);
  return { lists, used: used >= 0 && used < LISTS ? used : -1 };
}
export function fairyOf(value: Value): Fairy {
  const one = dict(value);
  const [flag, skills] = [dict(one.flag), dict(one.skillFlag)];
  const points = Object.fromEntries(POINTS.map(([key]) => [key, [whole(one[key]), Number(one[`${key}G`]) || 0]])) as unknown as Fairy["points"];
  return {
    id: whole(one.id), kind: whole(one.tid), name: String(one.name ?? ""), exp: whole(one.exp), growth: whole(one.gexp), food: whole(one.doh), points, bound: whole(one.binded) !== 0, guards: whole(one.state) === 1,
    cares: whole(flag.gnum), fruits: whole(flag.en), skills: Array.from({ length: SKILL_PLACES }, (_, index) => whole(skills[`s${index + 1}`])), order: orderOf(one.skillConfig),
  };
}
/** The level is the place of the first step that is not reached yet. */
export function levelFor(exp: number, table: readonly number[]): number {
  if (exp <= 0) return 1;
  const next = table.findIndex((step) => exp < step);
  return next < 0 ? table.length : next;
}
export const qualityOf = (growthLevel: number): number => Math.min(QUALITIES.length - 1, Math.max(0, Math.floor((growthLevel - 1) / 10)));
const EFFECTS = [20, 25, 30, 35, 40] as const;
const HUNGRY = 75;
const [WHOLE, STEP] = [100, 0.2];
const tenth = (value: number): number => Math.round(value * 10) / 10;
/** The two percentages that a fairy lends of its points: the one of its quality, and the one that hunger leaves of it. */
export const sharesOf = (growthLevel: number, food: number): readonly [quality: number, fed: number] =>
  [EFFECTS[qualityOf(growthLevel)]!, Math.floor(WHOLE - (Math.max(0, HUNGRY - Math.round(food / 100)) * WHOLE) / HUNGRY)];
/** What the growth level adds to each point per level. */
export const addedBy = (growthLevel: number): number => tenth(STEP * growthLevel);
export const ownGrowth = ({ points }: Fairy, point: Point): number => tenth(points[point][1]);
export const pointsOf = ({ points }: Fairy, point: Point, level: number, growthLevel: number): number => Math.round(points[point][0] + (level - 1) * (points[point][1] + addedBy(growthLevel)));
/** What the player gains from one of its points. */
export function lentBy(fairy: Fairy, point: Point, level: number, growthLevel: number): number {
  const share = (EFFECTS[qualityOf(growthLevel)]! * (1 - Math.max(0, HUNGRY - Math.round(fairy.food / 100)) / HUNGRY)) / WHOLE;
  const [base, more] = fairy.points[point];
  return Math.round(share * (base + (level - 1) * (more + STEP * growthLevel)));
}
/** What was reached since the last level and what the next one asks, or nothing at the highest one. */
export function stepOf(exp: number, table: readonly number[]): { readonly now: number; readonly most: number } | undefined {
  const next = table.findIndex((step) => exp < step);
  if (next < 0) return undefined;
  const from = next > 0 ? table[next - 1]! : 0;
  return { now: exp - from, most: table[next]! - from };
}
export const inOrder = (all: ReadonlyMap<number, Fairy>): readonly Fairy[] => [...all.values()].sort((a, b) => Number(b.guards) - Number(a.guards) || a.id - b.id);
export const orderValue = ({ lists, used }: Order): Dict => ({ ...Object.fromEntries(lists.map((list, index) => [index, Object.fromEntries(list.map((id, place) => [`c${place}`, id || -1]))])), select: used });
export const withSkill = ({ lists, used }: Order, list: number, place: number, id: number): Order => ({ used, lists: lists.map((one, index) => (index === list ? one.map((old, at) => (at === place ? id : old)) : one)) });

export interface Looks { readonly shown: number; readonly owned: readonly number[] }
const looksOf = (value: Dict): Looks => ({ shown: whole(value.actFairy), owned: String(value.actFairyList ?? "").split("|").map(Number).filter((id) => id > 0) });

const REFUSED: Readonly<Record<string, string>> = { rmb: "Không đủ tiền.", lv: "Tinh linh đã trưởng thành đến cấp cao nhất.", max: "Tinh linh đã đạt cấp cao nhất.", full: "Tinh linh đã no.", item: "Không dùng được vật phẩm này.", num: "Không đủ vật phẩm." };
const refused = (code: Value | undefined, out: string): Error => new Error(code === "out" ? out : (REFUSED[String(code)] ?? "Chưa làm được. Hãy xem lại điều kiện."));

/** All fairies of the player, kept in step with the news of the server. */
export class Fairies {
  readonly all = new Map<number, Fairy>();
  readonly changed = new Set<() => void>();
  constructor(private readonly session: Session) {
    session.listen("onUpdateFairy", (id, key, value) => {
      const now = whole(value);
      const part: Partial<Fairy> | undefined = key === "exp" ? { exp: now } : key === "gexp" ? { growth: now } : key === "doh" ? { food: now } : key === "state" ? { guards: now === 1 } : key === "name" ? { name: String(value) } : undefined;
      if (part) this.learn(whole(id), part);
    });
    session.listen("onDelFairy", (id) => { this.all.delete(whole(id)); this.tell(); });
    session.listen("onAddFairy", (one) => { const fairy = fairyOf(one!); this.all.set(fairy.id, fairy); this.tell(); });
  }
  private tell(): void { for (const heard of [...this.changed]) heard(); }
  private learn(id: number, part: Partial<Fairy>): void {
    const old = this.all.get(id);
    if (!old) return;
    this.all.set(id, { ...old, ...part });
    this.tell();
  }
  async read(): Promise<void> {
    const all = listOf(await this.session.ask("initCharFairy")).map(fairyOf);
    this.all.clear();
    for (const one of all) this.all.set(one.id, one);
    this.tell();
  }
  /** The first time on guard binds a fairy to the player. */
  async guard(id: number, on: boolean): Promise<void> {
    await this.session.ask("changeFairyState", id, on ? 1 : 0);
    if (on) this.learn(id, { bound: true });
  }
  /** Answers whether the growth was more than usual: 0 no, 1 a little, 2 a whole level. */
  async care(id: number, way: number): Promise<number> {
    const { f, cri, gnum, code } = await this.session.ask("fairyGrowUp", id, way);
    if (!f) throw refused(code, "Số lần nuôi dưỡng hôm nay đã hết.");
    this.keepCares(id, gnum);
    return whole(cri);
  }
  keepCares(id: number, left: Value | undefined): void { if (left !== undefined) this.learn(id, { cares: whole(left) }); }
  async feed(id: number, item: number): Promise<number> {
    const { f, num, code } = await this.session.ask("fairyRaise", id, item, 1);
    if (!f) throw refused(code, "Tinh linh đã no.");
    return whole(num);
  }
  async giveFruit(id: number, item: number): Promise<number> {
    const { f, num, en, code } = await this.session.ask("addFairyExp", id, [item], 1);
    if (!f) throw refused(code, "Hôm nay tinh linh không ăn thêm trái cây được nữa.");
    this.learn(id, { fruits: whole(en) });
    return whole(num);
  }
  async teach(id: number, book: number): Promise<void> {
    const answer = await this.session.ask("onSkill", id, book);
    if (!answer.flag) throw new Error(whole(answer.sindex) === 1 ? "Tinh linh đã biết kỹ năng này, hoặc cấp trưởng thành còn quá thấp." : "Không học được từ vật phẩm này.");
    this.learnSkill(id, answer);
  }
  /** A raised skill has a new number, so the lists that hold the old one follow. */
  async raiseSkill(id: number, place: number): Promise<void> {
    const before = this.all.get(id);
    const answer = await this.session.ask("upFairySkill", id, place);
    if (!answer.flag) throw new Error(whole(answer.sindex) === 3 ? "Kỹ năng đã đạt cấp cao nhất." : "Không đủ Sách Huấn Luyện Truyền Nhân.");
    this.learnSkill(id, answer);
    const [old, now] = [before?.skills[place - 1] ?? 0, whole(answer.skill)];
    if (before && old && before.order.lists.some((list) => list.includes(old))) await this.arrange(id, { ...before.order, lists: before.order.lists.map((list) => list.map((one) => (one === old ? now : one))) });
  }
  private learnSkill(id: number, { sindex, skill }: Dict): void {
    const old = this.all.get(id);
    const place = Number(String(sindex).slice(1)) - 1;
    if (old && place >= 0) this.learn(id, { skills: old.skills.map((one, index) => (index === place ? whole(skill) : one)) });
  }
  async arrange(id: number, order: Order): Promise<void> {
    await this.session.askQuiet("fairySkillConfigChange", id, orderValue(order));
    this.learn(id, { order });
  }
  async looks(): Promise<Looks> { return looksOf(await this.session.ask("getFairyResAndList")); }
  async buyLook(kind: number): Promise<Looks> { return looksOf(await this.session.ask("setFairyResList", kind)); }
  async wear(kind: number, on: boolean): Promise<void> { await this.session.ask("setFairyRes", kind, on ? 2 : 1); }
}
