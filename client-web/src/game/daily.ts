/** The daily window: what is on today, and the points for being active that open five chests. */
import type { Goal } from "../world/scene.ts";
import { dict } from "./battle.ts";
import type { Session } from "./session.ts";

export interface Way { readonly words: string; readonly window?: number; readonly goal?: Goal }
export interface Activity { readonly name: string; readonly time: string; readonly line: string; readonly level: number; readonly info: string; readonly prizes: readonly (readonly [words: string, picture: string])[]; readonly way?: Way }
/** "most" is -1 when there is no end. */
export interface Task { readonly id: number; readonly name: string; readonly info: string; readonly points: number; readonly most: number; readonly place: number; readonly way?: Way }
export interface DailyData { readonly activities: readonly Activity[]; readonly tasks: readonly Task[] }
export const CHESTS: readonly (readonly [item: number, points: number])[] = [[3255, 30], [3256, 60], [3257, 120], [3258, 210], [3259, 360]];

const [EVERY_DAY, MINUTES] = ["-1", 60];
const minutesOf = (time: string): number => { const [hours, minutes] = time.split(":").map(Number); return (hours ?? 0) * MINUTES + (minutes ?? 0); };
export type State = "Chưa mở" | "Đã mở" | "Đã kết thúc";
/** Nothing on a day without it. Days count from Sunday, as on the server. */
export function stateOf(time: string, now: Date): State | undefined {
  const [days = EVERY_DAY, hours = ""] = time.split("|");
  if (days !== EVERY_DAY && !days.split(",").includes(String(now.getDay()))) return undefined;
  const [from = "00:00", to = "23:59"] = hours.split("-");
  const minute = now.getHours() * MINUTES + now.getMinutes();
  return minute < minutesOf(from) ? "Chưa mở" : minute >= minutesOf(to) && to !== "23:59" ? "Đã kết thúc" : "Đã mở";
}
export const hoursOf = (time: string): string => time.split("|")[1] ?? "";

export class Diary {
  points = 0;
  isTaken = false;
  /** Minutes in the game today. */
  online = 0;
  private counts: ReadonlyMap<number, number> = new Map();
  readonly changed = new Set<() => void>();
  constructor(private readonly session: Session) {
    session.listen("updateDiaryData", (id, count, points) => {
      const all = dict(id);
      const isOne = all.id !== undefined;
      this.counts = new Map([...this.counts, [Number(isOne ? all.id : id), Number(isOne ? all.val : count)]]);
      this.points = Number((isOne ? all.act : points) ?? this.points);
      this.draw();
    });
  }
  count(task: Task): number { return this.counts.get(task.id) ?? 0; }
  isDone(task: Task): boolean { return task.most > 0 && this.count(task) >= task.most; }
  /** What is left to do comes first. */
  list(all: readonly Task[]): readonly Task[] { return [...all].sort((one, two) => Number(this.isDone(one)) - Number(this.isDone(two)) || one.place - two.place || one.id - two.id); }
  async load(): Promise<void> {
    const [{ act, ad, ...counts }, { t }] = [await this.session.ask("getCharDiaryData"), await this.session.ask("getTodayOnlineTime")];
    this.counts = new Map(Object.entries(counts).map(([id, count]) => [Number(id), Number(count)]));
    [this.points, this.isTaken, this.online] = [Number(act) || 0, ad === true, Number(t) || 0];
    this.draw();
  }
  async take(chest: number): Promise<void> {
    if (!(await this.session.ask("getDailyActAward", chest)).f) throw new Error("Chưa nhận được bảo rương.");
    this.isTaken = true;
    this.draw();
  }
  private draw(): void { for (const draw of this.changed) draw(); }
}
