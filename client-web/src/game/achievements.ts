/** What a player has achieved, as the server keeps it: finished ones with their time, steps on the way, and prizes already taken. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import type { Session } from "./session.ts";

/** "show" says how steps are shown: 1 as a list of names, 2 as bars. "pays" is 1 with a prize to take, 2 with one that comes by itself. */
export interface Achievement { readonly id: number; readonly name: string; readonly info: string; readonly detail: string; readonly prize: string; readonly kind: number; readonly type: number; readonly color: number; readonly points: number; readonly pays: number; readonly show: number; readonly needs: readonly Need[] }
export type Need = readonly [id: number, name: string, count: number];
export type Achievements = readonly Achievement[];

export const KINDS: Readonly<Record<number, string>> = { 1: "Cá nhân", 2: "Pet", 3: "Giao lưu", 4: "PVP", 5: "PVE", 6: "Sinh hoạt" };
export const TYPES: Readonly<Record<number, string>> = {
  101: "Cấp độ", 102: "Kỹ năng", 103: "Tu luyện", 104: "Tài sản", 105: "Trang bị", 106: "Thuộc tính", 107: "Danh hiệu", 108: "Tổng hợp", 109: "Tiểu Tinh Linh",
  201: "Thu thập", 202: "Bồi dưỡng", 203: "Tổng hợp", 204: "Sách Tiến Hóa", 301: "Bạn bè", 302: "Sư đồ", 303: "Bang hội", 304: "Hôn nhân", 305: "Tổng hợp",
  401: "Giác đấu", 402: "Liên server", 403: "Đoạt Bảo", 404: "Tổng hợp", 501: "Đánh bại", 502: "Phụ bản", 503: "Sự kiện", 504: "Nhiệm vụ", 505: "Cung", 506: "Quảng Trường Kỳ Thạch", 507: "Mạo Hiểm Bí Cảnh",
  601: "Nấu ăn", 602: "Chế dược", 603: "Câu cá", 604: "Thu thập", 605: "Trồng trọt", 606: "Tổng hợp", 607: "Trang Viên",
};
const KIND_OF_TYPE = 100;
export const typesOf = (kind: number): readonly number[] => Object.keys(TYPES).map(Number).filter((type) => Math.floor(type / KIND_OF_TYPE) === kind);
/** Smaller numbers are no times, as in the original. */
const FIRST_TIME = 999_999;
const [FINISHED, STEP] = [1, 2];
export const PRIZE_TO_TAKE = 1;
interface Step { readonly done: number; readonly progress: number }
const numbers = (all: Value | undefined): ReadonlyMap<number, number> => new Map(Object.entries(dict(all)).map(([id, value]) => [Number(id), Number(value)]));
const stepOf = (value: Value | undefined): Step => { const { done, progress } = dict(value); return { done: Number(done) || 0, progress: Number(progress) || 0 }; };

export class Deeds {
  points = 0;
  private finished: ReadonlyMap<number, number> = new Map();
  private steps: ReadonlyMap<number, Step> = new Map();
  private taken: ReadonlyMap<number, number> = new Map();
  readonly changed = new Set<() => void>();
  onFinished: (id: number) => void = () => undefined;
  constructor(private readonly session: Session) {
    session.listen("onChooseCharactor", (value) => {
      const { achieveLog, achieveReqLog, takeAchieveAwardLog, cData } = dict(value);
      this.finished = numbers(achieveLog);
      this.steps = new Map(Object.entries(dict(achieveReqLog)).map(([id, step]) => [Number(id), stepOf(step)]));
      this.taken = numbers(takeAchieveAwardLog);
      this.points = Number(dict(cData).achPnt) || 0;
      this.draw();
    });
    session.listen("onUpdateAchieve", (kind, id, value) => {
      if (Number(kind) === STEP) this.steps = new Map([...this.steps, [Number(id), stepOf(value)]]);
      if (Number(kind) === FINISHED) {
        const { done, achPnt } = dict(value);
        this.finished = new Map([...this.finished, [Number(id), Number(done)]]);
        this.points = Number(achPnt ?? this.points);
        this.onFinished(Number(id));
      }
      this.draw();
    });
    session.listen("updateAchieveAwardLog", (value) => { const { aid, num } = dict(value); this.taken = new Map([...this.taken, [Number(aid), Number(num)]]); this.draw(); });
  }
  isFinished(id: number): boolean { return (this.finished.get(id) ?? 0) > FIRST_TIME; }
  when(id: number): number { return this.isFinished(id) ? this.finished.get(id)! : 0; }
  /** A title may be asked for again and again, as in the original. */
  mayTake({ id, pays }: Achievement): boolean { return pays > 0 && this.isFinished(id) && (pays !== PRIZE_TO_TAKE || !((this.taken.get(id) ?? 0) > 0)); }
  isMet(deed: Achievement, need: Need): boolean { const step = this.steps.get(need[0]); return this.isFinished(deed.id) || (step?.done ?? 0) > 0 || (step?.progress ?? 0) > 0; }
  reached(deed: Achievement, [id, , count]: Need): number { return this.isFinished(deed.id) ? count : Math.min(count, this.steps.get(id)?.progress ?? 0); }
  /** Finished ones first, then the small ones before the big ones. */
  list(all: Achievements, isOf: (deed: Achievement) => boolean): Achievements {
    return all.filter(isOf).sort((one, two) => Number(this.isFinished(two.id)) - Number(this.isFinished(one.id)) || one.points - two.points || one.id - two.id);
  }
  latest(all: Achievements, count: number): Achievements { return all.filter(({ id }) => this.isFinished(id)).sort((one, two) => this.when(two.id) - this.when(one.id)).slice(0, count); }
  async take(deed: Achievement): Promise<void> {
    if (!(await this.session.ask("getAchieveAward", deed.id)).flag) throw new Error("Chưa nhận được phần thưởng.");
    this.taken = new Map([...this.taken, [deed.id, 1]]);
    this.draw();
  }
  private draw(): void { for (const draw of this.changed) draw(); }
}
