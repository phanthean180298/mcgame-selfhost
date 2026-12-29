/** The live quiz in the places of the original (QuestioningPanel): the question on top, the answers and three helpers below it, the best players at the right. */
import "./quizPanel.css";
import { HELPER_USES, LETTERS, phaseOf, Quiz, type Helper, type Letter, type Phase } from "../game/quiz.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { answerRow, type AnswerRow } from "./data.ts";
import { make } from "./dom.ts";
import { box, line, press, told, type Spot } from "./exact.ts";
import { Grid, type Head } from "./grid.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { strangerLines, type Meeting } from "./personLines.ts";
import { popMenu } from "./popMenu.ts";
import { isUpright } from "./tables.ts";

const TICK = 250;
/** The seconds turn green and then red when the time runs out. */
const [SOON, HURRY] = [8, 3];
const [WHITE, GREEN, RED, CREAM] = ["#ffffff", "#00ff00", "#ff0000", "#fff4b4"];
/** The frame around everything: how far it stands from the sides, and from the top. */
const [RIM, TITLE] = [5, 35];
const [QUESTION_SIZE, NUMBER_SIZE, ANSWER_ROW] = [16, 14, 35];
/** How long the tick or the cross stands beside the question. */
const MARK_TIME = 2000;
const TIMES: Readonly<Record<Phase, string>> = { waiting: "Bắt đầu cuộc thi cần chờ: ", reading: "Bắt đầu trả lời câu hỏi cần chờ: ", writing: "Thời gian trả lời còn lại: ", resting: "Thời gian trả lời còn lại: " };
const OVER = "Cuộc thi trả lời câu hỏi đã kết thúc, hệ thống sẽ phát phần thưởng kinh nghiệm dựa vào số điểm bạn đạt được.";
/** The words on each helper are those of the original. What it really does is told when the mouse rests on it. */
const HELPERS: readonly { readonly helper: Helper; readonly picture: string; readonly size: readonly [number, number]; readonly start: number; readonly name: string; readonly words: string; readonly about: string }[] = [
  { helper: "copy", picture: "quiz-eye", size: [29, 32], start: 30, name: "Tả Luân Nhãn", words: "Chọn và xếp hạng những đáp án giống nhau của người chơi", about: "Chọn một người trong bảng điểm để lấy đáp án người đó đã chọn." },
  { helper: "lens", picture: "quiz-lens", size: [30, 34], start: 24, name: "Phóng Đại Đồng", words: "Hệ thống tự động giúp bạn loại đáp án sai.", about: "Hệ thống tự động giúp bạn loại một đáp án sai." },
  { helper: "star", picture: "quiz-star", size: [30, 30], start: 28, name: "Sao may mắn", words: "Sau khi trả lời số điểm còn lại là 2.", about: "Trả lời đúng câu này được 2 điểm." },
];

interface Places {
  readonly size: { readonly width: number; readonly height: number };
  readonly question: Spot; readonly mark: Spot; readonly answers: Spot; readonly answer: Spot; readonly notes: Spot;
  readonly clockName: Spot; readonly clock: Spot; readonly restName: Spot; readonly rest: Spot;
  readonly helpers: readonly Spot[]; /** Where the first picture of a helper stands, when it is not the place of the original, and how far the next one is. */ readonly icons: readonly [start: number | undefined, step: number];
  readonly ranks: Spot; readonly grid: Spot; readonly heads: readonly Head[];
  readonly pointsName: Spot; readonly points: Spot; readonly placeName: Spot; readonly place: Spot; readonly drop: Spot;
}
const WIDE: Places = {
  size: { width: 650, height: 500 }, question: [10, 40, 470, 120], mark: [405, 145, 106, 90], answers: [10, 165, 470, 315], answer: [30, 180, 280, 30], notes: [316, 186, 154, 125],
  clockName: [15, 335, 144, 35], clock: [164, 335, 50, 35], restName: [258, 335, 130, 35], rest: [393, 335, 55, 35],
  helpers: [[15, 370, 148, 100], [171, 370, 148, 100], [327, 370, 148, 100]], icons: [undefined, 35],
  ranks: [485, 40, 155, 440], grid: [493, 48, 139, 259], heads: [["Tên", 69.5], ["Điểm", 69.5]],
  pointsName: [488, 392, 107, 20], points: [600, 392, 34, 20], placeName: [488, 420, 107, 20], place: [600, 420, 34, 20], drop: [572, 448, 60, 23],
};
/** An upright phone: the best players stand below. */
const TALL: Places = {
  size: { width: 350, height: 728 }, question: [10, 40, 330, 90], mark: [235, 100, 106, 90], answers: [10, 134, 330, 368], answer: [25, 142, 300, 30], notes: [20, 284, 310, 62],
  clockName: [14, 348, 110, 35], clock: [128, 348, 50, 35], restName: [178, 348, 108, 35], rest: [290, 348, 45, 35],
  helpers: [[14, 386, 104, 110], [123, 386, 104, 110], [232, 386, 104, 110]], icons: [5, 32],
  ranks: [10, 506, 330, 210], grid: [18, 514, 166, 194], heads: [["Tên", 83], ["Điểm", 83]],
  pointsName: [188, 526, 107, 20], points: [300, 526, 34, 20], placeName: [188, 554, 107, 20], place: [300, 554, 34, 20], drop: [270, 683, 60, 23],
};
/** Another order of the answers for every question, as in the original. */
const mixed = (): readonly Letter[] => LETTERS.map((letter) => ({ letter, place: Math.random() })).sort((one, two) => one.place - two.place).map(({ letter }) => letter);

export class QuizPanel {
  private box: HTMLElement | undefined;
  private readonly quiz: Quiz;
  private readonly body = make("div", "quiz-body");
  private places = WIDE;
  private grid = new Grid("Bảng điểm", WIDE.grid, WIDE.heads);
  private timer = 0;
  private isBusy = false;
  private row: { readonly id: number; readonly order: readonly Letter[]; readonly words: AnswerRow | undefined } | undefined;
  /** The question whose tick or cross was shown last. */
  private marked = 0;

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly meeting: () => Meeting) {
    this.quiz = new Quiz(session);
    this.quiz.changed = () => { this.readQuestion(); this.draw(); this.mark(); };
    session.listen("onStartQuestion", (isOpen) => { if (isOpen === true) tell("Đố vui đang mở ghi danh. Bấm nút Đố vui để tham gia."); });
  }
  toggle(): void {
    if (this.box) return this.close();
    if (this.quiz.state.joined) return this.open();
    askBox(this.ui, "Trả lời câu hỏi", "Giao diện ghi danh trả lời câu hỏi, xác nhận báo danh", () => void attempt(this.session, this.tell, this.join(), "Chưa ghi danh được."));
  }
  private async join(): Promise<void> {
    if (await this.quiz.join()) this.open();
    else this.tell("Quá giờ, ghi danh thất bại. Giờ mở có trong khung chat.");
  }
  private open(): void {
    if (this.box) return;
    this.places = isUpright() ? TALL : WIDE;
    this.grid = new Grid("Bảng điểm", this.places.grid, this.places.heads);
    this.box = originalWindow("Trả lời câu hỏi", this.places.size, () => this.close(), this.body);
    this.readQuestion();
    this.draw();
    showWindow(this.ui, this.box);
    this.timer = window.setInterval(() => this.drawClock(), TICK);
  }
  /** Closing only hides the window. The round goes on, as in the original. */
  private close(): void { clearInterval(this.timer); dropWindow(this.box); this.box = undefined; }
  private readQuestion(): void {
    const id = this.quiz.state.asked?.id;
    if (id === undefined || this.row?.id === id) return;
    const row = { id, order: mixed(), words: undefined };
    this.row = row;
    answerRow(id).then((words) => { if (this.row === row) { this.row = { ...row, words }; this.draw(); } }).catch((error: unknown) => { console.warn("The question could not be read.", error); this.quiz.note("Chưa đọc được câu hỏi này."); });
  }
  private async act(task: () => Promise<void>): Promise<void> {
    if (this.isBusy) return;
    this.isBusy = true;
    await attempt(this.session, this.tell, task(), "Chưa làm được việc này.");
    this.isBusy = false;
  }
  /** The tick or the cross that is drawn over the question when the points come. */
  private mark(): void {
    const { asked } = this.quiz.state;
    if (!this.box || !asked?.told || this.marked === asked.id) return;
    this.marked = asked.id;
    const film = at(make("div", `quiz-mark ${asked.result ? "right" : "wrong"}`), ...this.places.mark);
    this.box.append(film);
    setTimeout(() => film.remove(), MARK_TIME);
  }

  private readonly clockName = make("div");
  private drawClock(): void {
    const { phase, left } = phaseOf(this.quiz.state, Date.now());
    const color = phase !== "writing" && phase !== "resting" ? WHITE : left <= HURRY ? RED : left <= SOON ? GREEN : WHITE;
    this.clockName.replaceChildren(line(TIMES[phase], this.places.clockName, { size: NUMBER_SIZE, align: "right" }), line(`${left} giây`, this.places.clock, { size: NUMBER_SIZE, color }));
  }
  private draw(): void {
    if (!this.box) return;
    const { places } = this;
    const { asked, isOver, questions, notes } = this.quiz.state;
    const words = isOver ? OVER : asked && this.row?.words ? `${asked.number}.${this.row.words[0]}` : "";
    const question = told(words, places.question);
    question.classList.add("quiz-question");
    question.style.setProperty("--size", `${QUESTION_SIZE}px`);
    const log = at(make("div", "quiz-notes scroll", ...notes.map((note) => make("p", "", note))), ...places.notes);
    log.role = "log";
    log.style.color = CREAM!;
    this.body.replaceChildren(at(make("div", "well"), RIM, TITLE, places.size.width - 2 * RIM, places.size.height - TITLE - 3 * RIM), question, at(make("div", "well"), ...places.answers), ...this.answers(), log, this.clockName,
      line("Số câu hỏi còn lại: ", places.restName, { size: NUMBER_SIZE, align: "right" }), line(asked ? String(questions - asked.number) : "", places.rest, { size: NUMBER_SIZE }), ...this.helpers(), ...this.ranks());
    log.scrollTop = log.scrollHeight;
    this.drawClock();
  }
  private answers(): readonly HTMLElement[] {
    const { asked } = this.quiz.state;
    const { row } = this;
    const [left, top, width, height] = this.places.answer;
    if (!asked || !row?.words) return [];
    return row.order.flatMap((letter, place) => {
      const words = row.words?.[LETTERS.indexOf(letter) + 1];
      if (!words || asked.gone.includes(letter)) return [];
      return [box(`${letter}.${words}`, [left, top + ANSWER_ROW * place, width, height], asked.picked === letter, () => void this.act(() => this.quiz.answer(letter)))];
    });
  }
  private helpers(): readonly HTMLElement[] {
    const { asked, used } = this.quiz.state;
    const [start, step] = this.places.icons;
    return HELPERS.map(({ helper, picture, size: [width, height], start: own, name, words, about }, index) => {
      const left = HELPER_USES - used[helper];
      const icons = Array.from({ length: left }, (_, place) => at(make("i", picture), (start ?? own) + step * place, 5, width, height));
      const one = at(make("button", "quiz-helper", ...icons, make("b", "", name), make("span", "", words)), ...this.places.helpers[index]!);
      one.type = "button";
      one.disabled = left <= 0;
      one.addEventListener("click", () => { if (asked) void this.act(() => this.help(helper)); });
      return hint(one, () => about);
    });
  }
  private help(helper: Helper): Promise<void> {
    if (helper === "lens") return this.quiz.lens();
    if (helper === "star") return this.quiz.star();
    if (this.grid.chosen) return this.quiz.copy(Number(this.grid.chosen));
    this.quiz.note("Trước tiên cần chọn đối tượng sử dụng vật phẩm");
    return Promise.resolve();
  }
  private ranks(): readonly HTMLElement[] {
    const { places } = this;
    const { rivals, points, place, joined } = this.quiz.state;
    this.grid.fill(rivals.map(({ id, name, points: theirs }) => ({ id: String(id), cells: [name, String(theirs)], open: (x, y) => popMenu(this.ui, x, y, strangerLines(this.meeting(), String(id), name)) })));
    const drop = press("Bỏ câu hỏi", places.drop, "plain", () => askBox(this.ui, "Trả lời câu hỏi", "Xác nhận bỏ câu hỏi này? Nếu bỏ sẽ không nhận được câu tiếp theo", () => void this.act(async () => { await this.quiz.leave(); this.close(); })));
    drop.disabled = !joined;
    const number = (words: string, name: string, nameSpot: Spot, spot: Spot): readonly HTMLElement[] => [line(name, nameSpot, { size: NUMBER_SIZE, align: "right" }), line(words, spot, { size: NUMBER_SIZE })];
    return [at(make("div", "well"), ...places.ranks), this.grid.element, ...number(String(points), "Tổng điểm hiện tại: ", places.pointsName, places.points), ...number(String(place), "Hạng hiện tại: ", places.placeName, places.place), drop];
  }
}
