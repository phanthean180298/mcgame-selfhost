/** The live quiz in the places of the original: the question on top, answers and helpers below it, the best players at the right. */
import "./quizPanel.css";
import { HELPER_USES, LETTERS, phaseOf, Quiz, type Helper, type Phase } from "../game/quiz.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { answerRow, number, type AnswerRow } from "./data.ts";
import { make } from "./dom.ts";
import { button } from "./frame.ts";
import { hint } from "./hover.ts";
import { dropWindow, originalWindow, showWindow } from "./original.ts";
import { isUpright } from "./tables.ts";

const TICK = 250;
const HURRY = 3;
const TIMES: Readonly<Record<Phase, string>> = { waiting: "Bắt đầu cuộc thi cần chờ:", reading: "Bắt đầu trả lời câu hỏi cần chờ:", writing: "Thời gian trả lời còn lại:", resting: "Hết giờ, chờ câu tiếp theo" };
const HELPERS: readonly (readonly [Helper, string, string])[] = [
  ["copy", "Tả Luân Nhãn", "Chọn một người trong bảng điểm để lấy đáp án người đó đã chọn."],
  ["lens", "Phóng Đại Đồng", "Hệ thống tự động giúp bạn loại một đáp án sai."],
  ["star", "Sao May Mắn", "Trả lời đúng câu này được 2 điểm."],
];

export class QuizPanel {
  private box: HTMLElement | undefined;
  private readonly quiz: Quiz;
  private readonly clock = make("p", "quiz-clock");
  private readonly body = make("div", "quiz-body");
  private timer = 0;
  private rival = 0;
  private isBusy = false;
  private row: { readonly id: number; readonly words: AnswerRow | undefined } | undefined;

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.quiz = new Quiz(session);
    this.quiz.changed = () => { this.readQuestion(); this.draw(); };
    session.listen("onStartQuestion", (isOpen) => { if (isOpen === true) tell("Đố vui đang mở ghi danh. Bấm nút Đố vui để tham gia."); });
  }
  toggle(): void {
    if (this.box) return this.close();
    if (this.quiz.state.joined) return this.open();
    askBox(this.ui, "Đố vui", "Giao diện ghi danh trả lời câu hỏi, xác nhận báo danh?", "Đồng ý", () => void attempt(this.session, this.tell, this.join(), "Chưa ghi danh được."));
  }
  private async join(): Promise<void> {
    if (await this.quiz.join()) this.open();
    else this.tell("Chưa đến giờ ghi danh. Giờ mở có trong khung chat.");
  }
  private open(): void {
    if (this.box) return;
    this.box = originalWindow("Trả lời câu hỏi", isUpright() ? { width: 350, height: 640 } : { width: 650, height: 500 }, () => this.close(), this.body);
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
    this.row = { id, words: undefined };
    answerRow(id).then((words) => { if (this.row?.id === id) { this.row = { id, words }; this.draw(); } }).catch((error: unknown) => { console.warn("The question could not be read.", error); this.quiz.note("Chưa đọc được câu hỏi này."); });
  }
  private async act(task: () => Promise<void>): Promise<void> {
    if (this.isBusy) return;
    this.isBusy = true;
    await attempt(this.session, this.tell, task(), "Chưa làm được việc này.");
    this.isBusy = false;
  }

  private drawClock(): void {
    const { isOver } = this.quiz.state;
    const { phase, left } = phaseOf(this.quiz.state, Date.now());
    this.clock.hidden = isOver;
    this.clock.classList.toggle("hurry", phase === "writing" && left <= HURRY);
    this.clock.replaceChildren(`${TIMES[phase]} `, ...(phase === "resting" ? [] : [make("b", "", `${left} giây`)]));
    this.body.classList.toggle("quiz-open", phase === "writing");
  }
  private draw(): void {
    if (!this.box) return;
    this.body.replaceChildren(this.question(), this.answers(), this.ranks());
    this.drawClock();
  }
  private question(): HTMLElement {
    const { asked, isOver } = this.quiz.state;
    const words = isOver ? "Cuộc thi trả lời câu hỏi đã kết thúc, hệ thống sẽ phát phần thưởng kinh nghiệm dựa vào số điểm bạn đạt được."
      : asked ? `${asked.number}. ${this.row?.words?.[0] ?? "Đang đọc câu hỏi…"}` : "Đang chờ người chơi khác…";
    return make("p", "well quiz-question", words);
  }
  private answers(): HTMLElement {
    const { asked, isOver, used, questions, notes, joined } = this.quiz.state;
    const lines = isOver ? [] : LETTERS.flatMap((letter, index) => {
      const words = this.row?.words?.[index + 1];
      if (!asked || !words || asked.gone.includes(letter)) return [];
      const one = button(`${letter}. ${words}`, "plain", () => void this.act(() => this.quiz.answer(letter)));
      one.classList.add("quiz-answer");
      one.ariaPressed = String(asked.picked === letter);
      return [one];
    });
    const helpers = HELPERS.map(([helper, name, about]) => {
      const left = HELPER_USES - used[helper];
      const one = button("", "plain", () => void this.act(() => this.help(helper)));
      one.replaceChildren(make("b", "", name), make("span", "", `còn ${left}/${HELPER_USES}`));
      one.disabled = left <= 0 || !joined || !asked;
      hint(one, () => about);
      return one;
    });
    const log = make("div", "quiz-notes", ...notes.map((words) => make("p", "", words)));
    log.role = "log";
    return make("section", "well quiz-answers", make("div", "quiz-lines", ...lines), log, make("div", "quiz-times", this.clock, make("p", "", "Số câu hỏi còn lại: ", make("b", "", String(questions - (asked?.number ?? 0))))), make("div", "quiz-helpers", ...helpers));
  }
  private help(helper: Helper): Promise<void> {
    if (helper === "lens") return this.quiz.lens();
    if (helper === "star") return this.quiz.star();
    if (this.rival > 0) return this.quiz.copy(this.rival);
    this.quiz.note("Trước tiên cần chọn đối tượng sử dụng vật phẩm");
    return Promise.resolve();
  }
  private ranks(): HTMLElement {
    const { rivals, points, place, joined } = this.quiz.state;
    const me = Number(this.session.me);
    const rows = rivals.map(({ id, name, points: theirs }) => {
      const one = make("button", "quiz-rival", make("span", "", name), make("b", "", number.format(theirs)));
      one.type = "button";
      one.disabled = id === me;
      one.ariaPressed = String(this.rival === id);
      one.addEventListener("click", () => { this.rival = id; this.draw(); });
      return one;
    });
    const drop = button("Bỏ câu hỏi", "main", () => askBox(this.ui, "Bỏ câu hỏi", "Xác nhận bỏ câu hỏi này? Nếu bỏ sẽ không nhận được câu tiếp theo.", "Đồng ý", () => void this.act(async () => { await this.quiz.leave(); this.close(); })));
    drop.disabled = !joined;
    return make("section", "well quiz-ranks", make("div", "quiz-head", make("span", "", "Tên"), make("span", "", "Điểm")), make("div", "quiz-rivals scroll", ...(rows.length > 0 ? rows : [make("p", "soft", "Điểm hiện sau câu đầu tiên.")])),
      make("p", "", "Tổng điểm hiện tại: ", make("b", "", number.format(points))), make("p", "", "Hạng hiện tại: ", make("b", "", place > 0 ? String(place) : "-")), drop);
  }
}
