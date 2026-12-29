/** "Mê Trận": 54 places in 9 rows, one event on each. The server knows the way, this keeps what it told. */
import type { Value } from "../net/channel.ts";
import { dict, listOf, type Dict } from "./battle.ts";
import type { Session } from "./session.ts";

export const LEAST_LEVEL = 120;
export const [COLUMNS, CELLS] = [6, 54];
export const EXTRA_GOLD = 5;
export const CHESTS = [["Trắng", "#ffffff"], ["Lục", "#7fff00"], ["Lam", "#0000ff"], ["Tím", "#9400d3"], ["Cam", "#ffd306"]] as const;
export const CHEST_GIFTS = [
  "x1 Công Trạng hoặc x5 exp, Dược Thủy Nuôi Dưỡng Thú Cưỡi*1, Ngọc Vinh Quang*1, có cơ hội nhận Ấn Chương Mê Trận",
  "x2 Công Trạng hoặc x7.5 exp, Dược Thủy Nuôi Dưỡng Thú Cưỡi*2, Dược Thủy Tiến Hóa Thú Cưỡi*1, Ngọc Vinh Quang*1, có cơ hội nhận Ấn Chương Mê Trận",
  "x3 Công Trạng hoặc x12.5 exp, Dược Thủy Nuôi Dưỡng Thú Cưỡi*3, Dược Thủy Tiến Hóa Thú Cưỡi*2, Ngọc Vinh Quang*2, có cơ hội nhận Ấn Chương Mê Trận",
  "x4 Công Trạng hoặc x20 exp, Dược Thủy Nuôi Dưỡng Thú Cưỡi*4, Dược Thủy Tiến Hóa Thú Cưỡi*5, Ngọc Vinh Quang*3, có cơ hội nhận Ấn Chương Mê Trận",
  "x5 Công Trạng hoặc x35 exp, Dược Thủy Nuôi Dưỡng Thú Cưỡi*9, Dược Thủy Tiến Hóa Thú Cưỡi*10, Ngọc Vinh Quang*4, 100% nhận Ấn Chương Mê Trận",
] as const;
/** By the numbers of the server, from 1 on. */
export const EVENTS = [
  ["Tâm Khiêu Ma Pháp", "Chuyển đến 1 vị trí ngẫu nhiên trong phạm vi từ 1 - 2 ô, không biết ai là đối thủ đang chờ bạn phía trước?"],
  ["Không Gian Mộng Ảo", "Chuyển đến Điểm Đầu hoặc Điểm Cuối, là thiên thần hay ác quỷ? Hãy chuẩn bị tinh thần đi!"],
  ["Giảm Thiểu Hành Động", "Không may bạn đã trúng phải gian kế của kẻ địch, giảm ngẫu nhiên từ 1 – 3 Lực Hành Động."],
  ["Gia Tăng Hành Động", "Từ sâu thẳm rừng già xuất hiện đám tâm linh, tăng ngẫu nhiên từ 1 – 3 Lực Hành Động."],
  ["Tuyền Thủy Sinh Mệnh", "May mắn gặp phải Giếng Sinh Mệnh, nhân vật và pet hồi phục 20% HP"],
  ["Cạm Bẫy Chí Mạng", "Không may gặp phải Cạm Bẫy Chí Mạng, bạn và pet mất 20% HP"],
  ["Nữ Thần May Mắn", "Nữ Thần May Mắn đã đến, bạn và pet ngẫu nhiên tăng 20% tấn công, tốc độ, phòng ngự và giới hạn HP"],
  ["Giảm Giá Tinh Phẩm", "Chúc mừng bạn có cơ hội mua vật phẩm quý với 1 cái giá hời!"],
  ["Khai Mở Bảo Rương", "Bạn đã may mắn nhận được bảo rương, bên trong chứa nhiều phần thưởng giá trị!"],
  ["Đáp Án Trí Tuệ", "Để ta thử thách trí thông minh của ngươi, trả lời ta 5 câu đi! Trả lời đúng sẽ nhận thưởng! Và đương nhiên đáp sai sẽ bị trừng phạt."],
  ["Quái Vật Làm Loạn", "Khi gặp Quái Vật làm loạn (độ khó thường), chiến thắng sẽ nhận thưởng, thất bại thì HP của nhân vật và pet giảm 20%"],
  ["Tiểu Đội Tinh Anh", "Khi gặp Tiểu Đội Tinh Anh (độ khó thường), chiến thắng sẽ nhận thưởng, thất bại thì HP của nhân vật và pet giảm 20%"],
  ["Mật Lâm Ngộ Tập", "Khi gặp Mật Lâm Ngộ Tập (độ khó thường), chiến thắng sẽ nhận thưởng, thất bại thì HP của nhân vật và pet giảm 20%"],
  ["Khiêu Chiến BOSS", "Khi khiêu chiến BOSS, chiến thắng sẽ nhận thưởng, thất bại thì HP của nhân vật và pet giảm 20%"],
] as const;
/** The list of kinds in the order of its pictures, in the shorter words that the original has for it. */
export const KINDS = [
  "Tăng 1 lượng HP, tấn công, phòng ngự, tốc độ", "Chuyển đến Điểm Đầu hoặc Điểm Cuối.", "Hồi phục 1 lượng HP", "Có cơ hội mua được vật phẩm giảm giá", "Giảm 1 lượng HP",
  "Trả lời 1 lượng câu hỏi, lượng câu đáp đúng càng cao, phần thưởng càng nhiều", "Tăng từ 1- 3 điểm hành động", "Có cơ hội rút nhận bảo vật", "Giảm từ 1- 3 điểm hành động",
  "Chuyển đến 1 vị trí ngẫu nhiên trong phạm vi từ 1 - 2 ô", "Khi gặp Quái Vật Làm Loạn, nếu thất bại thì HP của nhân vật và pet sẽ giảm 20%", "Khi gặp Mật Lâm Ngộ Tập, nếu thất bại thì HP của nhân vật và pet sẽ giảm 20%",
  "Khi gặp Tiểu Đội Tinh Anh, nếu thất bại thì HP của nhân vật và pet sẽ giảm 20%", "Khi khiêu chiến BOSS, nếu thất bại thì HP của nhân vật và pet sẽ giảm 20%",
] as const;
/** From here on an event is a fight, which starts by itself. */
const FIRST_FIGHT = 11;
/** Good things cannot be passed by. */
const KEPT: readonly number[] = [4, 5, 7, 8, 9];
export const canSkip = (event: number): boolean => !KEPT.includes(event);

export interface Before { readonly cost: number; readonly entries: number; readonly free: number; readonly chest: number }
export interface Run { readonly actions: number; readonly skips: number; readonly heals: number; readonly cell: number; readonly seen: ReadonlySet<number>; readonly blessings: readonly number[] }
export interface Quiz { readonly questions: readonly number[]; readonly answered: number; readonly right: number }

export function beforeOf(value: Value | undefined): Before | undefined {
  const { preData } = dict(value);
  if (!preData) return undefined;
  const { cost, enterNumRemain, refreshNumFree, level } = dict(preData);
  return { cost: Number(cost) || 0, entries: Number(enterNumRemain) || 0, free: Number(refreshNumFree) || 0, chest: Number(level) || 1 };
}
/** The places seen before come as keys of their own beside the counts. */
export function runOf(value: Value | undefined): Run | undefined {
  const data = dict(value);
  if (data.currentIndex === undefined || data.currentIndex === null) return undefined;
  const cells = Array.from({ length: CELLS }, (_, cell) => cell).filter((cell) => data[String(cell)] === true);
  return { actions: Number(data.actNum) || 0, skips: Number(data.skipNum) || 0, heals: Number(data.recoverNum) || 0, cell: Number(data.currentIndex), seen: new Set(cells), blessings: listOf(data.mazeBuff).map(Number) };
}
const quizOf = ({ question, answerNum, rightNum }: Dict): Quiz => ({ questions: listOf(question).map(Number), answered: Number(answerNum) || 0, right: Number(rightNum) || 0 });

export class Maze {
  run: Run | undefined;
  /** The event of this place that still waits for the player. */
  event = 0;
  quiz: Quiz | undefined;
  changed: () => void = () => undefined;
  /** Grows when a run ends, so that a late answer does not open it again. */
  private ended = 0;
  constructor(private readonly session: Session) {
    session.listen("updateMazeInfoData", (value) => this.take(value));
    session.listen("showMazeDiscPanel", (value) => { this.event = Number(dict(value).type) || 0; this.changed(); });
    session.listen("showMazeQuestionPanel", (value) => { this.quiz = quizOf(dict(value)); this.changed(); });
    session.listen("leaveMaze", () => this.leave());
  }
  private take(value: Value | undefined): void {
    this.run = runOf(value) ?? this.run;
    this.changed();
  }
  private leave(): void {
    this.ended += 1;
    [this.run, this.event, this.quiz] = [undefined, 0, undefined];
    this.changed();
  }
  async before(): Promise<Before | undefined> { return beforeOf(await this.session.ask("getMazePreDate")); }
  async refresh(): Promise<Before | undefined> { return beforeOf(await this.session.ask("refreshMaze")); }
  /** The map comes by itself. */
  async enter(): Promise<void> { await this.session.ask("enterMaze"); }
  confirm(): Promise<void> {
    if (this.event < FIRST_FIGHT) return this.settle("mazeConfirm");
    this.event = 0;
    this.changed();
    this.session.sendOnly("mazeConfirm");
    return Promise.resolve();
  }
  skip(): Promise<void> { return this.settle("mazeSkip"); }
  /** A refusal leaves the event open. */
  private async settle(call: string): Promise<void> {
    const { event, ended } = this;
    this.event = 0;
    this.changed();
    try {
      const data = await this.session.ask(call);
      if (ended === this.ended) this.take(data);
    } catch (error) {
      if (ended !== this.ended) return;
      this.event ||= event;
      this.changed();
      throw error;
    }
  }
  async more(what: "Skip" | "Recover"): Promise<void> { this.take(await this.session.ask(`mazeBuy${what}Num`)); }
  heal(): void { this.session.sendOnly("mazeRecover"); }
  async goOut(): Promise<void> { await this.session.ask("mazeLeave"); }
  /** The server alone knows the right choice. */
  async answer(picked: string): Promise<void> {
    const { quiz } = this;
    if (!quiz) return;
    const isLast = quiz.answered + 1 >= quiz.questions.length;
    if (isLast) {
      this.quiz = undefined;
      this.changed();
      return this.session.sendOnly("answerMazeQuestion", { picked });
    }
    const { answerNum, rightNum } = await this.session.ask("answerMazeQuestion", { picked });
    if (answerNum === undefined) return;
    this.quiz = { ...quiz, answered: Number(answerNum), right: Number(rightNum) || 0 };
    this.changed();
  }
}
