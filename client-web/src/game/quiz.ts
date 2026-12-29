/** The live quiz: sign up, read a question, answer it, and three helpers that work three times each. The server keeps the time and the points. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";
import type { Session } from "./session.ts";

export const LETTERS = ["A", "B", "C", "D"] as const;
export type Letter = (typeof LETTERS)[number];
export type Helper = "copy" | "lens" | "star";
export const HELPER_USES = 3;
const SECOND = 1000;
const [READ_TIME, WRITE_TIME, QUESTIONS] = [10 * SECOND, 15 * SECOND, 20];
const RIGHT = 1;
const WRONG = -1;
/** Answers the server did not take, by the number it gives. */
const REFUSALS: Readonly<Record<number, string>> = { 2: "Chưa đến thời gian trả lời", 3: "Quá giờ trả lời", 4: "Đã trả lời rồi" };
const NOTES = 5;

export interface Rival { readonly id: number; readonly name: string; readonly points: number }
export interface Asked { readonly number: number; readonly id: number; readonly at: number; readonly picked?: Letter; readonly result?: boolean; /** The player was told whether the answer was right. */ readonly told?: boolean; readonly gone: readonly Letter[] }
export interface QuizState {
  readonly joined: boolean;
  readonly isOver: boolean;
  /** When the first question comes. */
  readonly start: number;
  readonly read: number; readonly write: number; readonly questions: number;
  readonly asked?: Asked;
  readonly used: Readonly<Record<Helper, number>>;
  readonly points: number; readonly place: number;
  readonly rivals: readonly Rival[];
  readonly notes: readonly string[];
}
export const FRESH: QuizState = { joined: false, isOver: false, start: 0, read: READ_TIME, write: WRITE_TIME, questions: QUESTIONS, used: { copy: 0, lens: 0, star: 0 }, points: 0, place: 0, rivals: [], notes: [] };

export type Phase = "waiting" | "reading" | "writing" | "resting";
/** What time it is in the round, and the whole seconds left of it. */
export function phaseOf({ asked, start, read, write }: QuizState, now: number): { readonly phase: Phase; readonly left: number } {
  const left = (end: number): number => Math.max(0, Math.ceil((end - now) / SECOND));
  if (!asked) return { phase: "waiting", left: left(start) };
  if (now < asked.at + read) return { phase: "reading", left: left(asked.at + read) };
  return now < asked.at + read + write ? { phase: "writing", left: left(asked.at + read + write) } : { phase: "resting", left: 0 };
}
export const noted = (state: QuizState, words: string): QuizState => ({ ...state, notes: [...state.notes, words].slice(-NOTES) });
export function joinedWith(value: Value, now: number): QuizState {
  const { rtime, wtime, qnum, sec, apply } = dict(value);
  const state: QuizState = { ...FRESH, joined: true, start: now + Number(sec ?? 0) * SECOND, read: Number(rtime) || READ_TIME, write: Number(wtime) || WRITE_TIME, questions: Number(qnum) || QUESTIONS };
  if (apply === true) return noted(state, "Đã báo danh");
  const news = noted(state, "Ghi danh thành công, vui lòng chờ ra đề");
  return Number(sec ?? 0) > 0 ? noted(news, `Còn ${Number(sec)} giây nữa sẽ bắt đầu câu hỏi, đang chờ người chơi khác…`) : news;
}
export function askedWith(state: QuizState, value: Value | undefined, now: number): QuizState {
  const { qnum, qid } = dict(value);
  return { ...state, joined: true, isOver: false, asked: { number: Number(qnum) + 1, id: Number(qid), at: now, gone: [] } };
}
/** The points come after the time for the answer, and only then the player is told whether it was right. */
export function rankedWith(state: QuizState, value: Value | undefined): QuizState {
  const { rank, self } = dict(value);
  const { order, pnt } = dict(self);
  const rivals = listOf(rank).map(dict).map(({ cid, cName, pnt: points }) => ({ id: Number(cid), name: String(cName), points: Number(points) }));
  const news = { ...state, rivals, points: Number(pnt ?? 0), place: order === undefined ? 0 : Number(order) + 1 };
  const { asked } = state;
  if (asked?.result === undefined || asked.told) return news;
  return noted({ ...news, asked: { ...asked, told: true } }, asked.result ? "Chúc mừng bạn trả lời đúng" : "Tiếc quá, trả lời sai rồi");
}
const letterOf = (value: Value | undefined): Letter | undefined => LETTERS.find((letter) => letter === String(value));

export class Quiz {
  state = FRESH;
  changed: () => void = () => undefined;
  constructor(private readonly session: Pick<Session, "ask" | "askNumber" | "listen">, private readonly now: () => number = Date.now) {
    session.listen("onShowQuestion", (asked) => this.keep(askedWith(this.state, asked, this.now())));
    session.listen("onQuestionRank", (rank) => this.keep(rankedWith(this.state, rank)));
    session.listen("onQuestionFinish", () => { if (this.state.joined) this.keep({ ...this.state, joined: false, isOver: true }); });
  }
  private keep(state: QuizState): void { this.state = state; this.changed(); }
  note(words: string): void { this.keep(noted(this.state, words)); }

  /** False when the sign-up is closed. The server then says in the chat when the next round is. */
  async join(): Promise<boolean> {
    const answer = await this.session.ask("subQuestionApply");
    if (answer.f !== true) return false;
    this.keep(joinedWith(answer, this.now()));
    return true;
  }
  async leave(): Promise<void> {
    await this.session.ask("dropQuestion");
    this.keep(FRESH);
  }
  async answer(letter: Letter): Promise<void> {
    const { asked } = this.state;
    const { phase } = phaseOf(this.state, this.now());
    if (!asked || phase === "waiting" || phase === "reading") return this.note(REFUSALS[2]!);
    if (phase === "resting") return this.note(REFUSALS[3]!);
    if (asked.picked) return this.note(REFUSALS[4]!);
    this.settle(asked.id, letter, await this.session.askNumber("subAnswer", letter));
  }
  /** Keeps an answer that the server took. A new question may have come in the meantime. */
  private settle(question: number, letter: Letter, result: number): void {
    const { asked } = this.state;
    if (asked?.id !== question) return;
    if (result === RIGHT || result === WRONG) this.keep({ ...this.state, asked: { ...asked, picked: letter, result: result === RIGHT } });
    else this.note(REFUSALS[result] ?? "Chưa gửi được câu trả lời.");
  }
  private spent(helper: Helper, used: Value | undefined): void { this.state = { ...this.state, used: { ...this.state.used, [helper]: Number(used ?? 0) } }; }

  /** Gives the answer that another player gave. */
  async copy(rival: number): Promise<void> {
    const question = this.state.asked?.id ?? 0;
    const { f, a, aR, num } = await this.session.ask("useXLY", rival);
    const letter = letterOf(a);
    if (f !== true || !letter) return this.note("Người chơi này chưa trả lời, hoặc chưa đến thời gian trả lời.");
    this.spent("copy", num);
    this.note(`Sử dụng thành công, hệ thống tự động giúp bạn chọn đáp án: ${letter}`);
    this.settle(question, letter, Number(aR));
  }
  async lens(): Promise<void> {
    const { f, d, num } = await this.session.ask("useFDJ");
    const letter = letterOf(d);
    const { asked } = this.state;
    if (f !== true || !letter || !asked) return this.note("Chưa dùng được lúc này.");
    this.spent("lens", num);
    this.state = { ...this.state, asked: { ...asked, gone: [...asked.gone, letter] } };
    this.note(`Hệ thống sẽ tự động giúp bạn bỏ 1 đáp án sai: ${letter}`);
  }
  async star(): Promise<void> {
    const { f, num } = await this.session.ask("useXYX");
    if (f !== true) return this.note("Chưa dùng được lúc này.");
    this.spent("star", num);
    this.note("Sử dụng Sao May Mắn thành công, lần trả lời này nếu trả lời chính xác thì sẽ nhận được điểm thưởng gấp đôi");
  }
}
