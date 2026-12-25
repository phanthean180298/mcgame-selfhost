/** Inside "Mê Trận": the board at the right (MazeInfoPanel), the event of a place (MazeDiscPanel) and the five questions (MazeQuestionPanel). */
import { canSkip, CELLS, COLUMNS, EVENTS, EXTRA_GOLD, type Maze, type Run } from "../game/maze.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { answerRow } from "./data.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const [BOARD, CELL] = [{ width: 200, height: 556 }, 29];
/** The rows of the game above and below the board. */
const ROOM = 130;
const LETTERS = ["A", "B", "C", "D"] as const;
const BLESSINGS: Readonly<Record<number, string>> = { 2688: "Tăng 20% tấn công", 2689: "Tăng 20% tốc độ", 2690: "Tăng 20% HP", 2691: "Tăng 20% phòng ngự" };
const HOW = `Quy Tắc:
1. Chỉ khi chiến thắng đến Điểm Cuối mới nhận được Bảo Rương. Mỗi lần qua 1 ô xanh dương thì sẽ được tự do chọn 4 ô bên trái xung quanh để di chuyển (có thể tham khảo chỉ thị bản đồ nhỏ).
2. Mỗi ô sẽ có sự kiện tương ứng, phải hoàn thành mới có thể tiếp tục đi và nhận thưởng (Có thể chọn “Bỏ qua” để rời khỏi sự kiện nhưng không nhận được phần thưởng).
3. Mỗi lần di chuyển sẽ mất 1 Lực Hành Động, mỗi người mặc định có 25 Lực Hành Động, tùy vào sự kiện mà tăng hoặc giảm Lực Hành Động này. Khi Lực Hành Động là 0 thì không thể đến Điểm Cuối và xem như thất bại, không thể nhận Phần Thưởng Cuối.
4. Độ khó quái vật trong Mê Trận: Quái Vật Làm Loạn < Tiểu Đội Tinh Anh < Mật Lâm Ngộ Tập < BOSS Khiêu Chiến, độ khó càng cao phần thưởng càng giá trị. Mỗi lần chiến đấu thất bại sẽ không nhận trừng phạt tử vong, nhưng HP của nhân vật và pet giảm 20% (có 3 lần hồi máu miễn phí).
5. Trong Mê Trận không thể mở túi, không thể hồi máu khi chiến đấu. Khi chuyển kênh sẽ bị đưa ra khỏi Mê Trận (mặc định là thất bại). Nếu rớt mạng phải đăng nhập đúng kênh mới có thể vào lại Mê Trận.`;
const cellLook = (cell: number, { cell: here, seen }: Run): string => {
  if (cell === here) return cell === 0 ? "start" : "here";
  if (cell === 0) return "first";
  if (cell === CELLS - 1) return "end";
  return seen.has(cell) ? "seen" : "new";
};

export class MazeRun {
  private readonly board = make("aside", "original maze-board");
  private box: HTMLElement | undefined;
  private words: HTMLElement | undefined;
  private shown = "";
  private isFolded = false;
  constructor(private readonly maze: Maze, private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    maze.changed = () => this.draw();
    addEventListener("resize", () => this.fit());
    this.board.ariaLabel = "Mê Trận";
  }
  private do(asked: Promise<unknown>): void { void attempt(this.session, this.tell, asked, "Chưa làm được. Hãy thử lại."); }
  private ask(words: string, done: () => void): void { askBox(this.ui, "Mê Trận", words, "Xác nhận", done); }
  private fit(): void { this.board.style.zoom = String(Math.min(1, Math.max(0.55, (innerHeight - ROOM) / BOARD.height))); }

  private draw(): void {
    const { run } = this.maze;
    this.ui.classList.toggle("in-maze", run !== undefined);
    if (run) {
      this.drawBoard(run);
      if (!this.board.isConnected) this.ui.append(this.board);
      this.fit();
    } else this.board.remove();
    this.drawEvent();
  }
  private drawBoard(run: Run): void {
    const { maze } = this;
    const fold = at(make("button", `maze-fold${this.isFolded ? " shut" : ""}`), -12, 240, 12, 25);
    Object.assign(fold, { type: "button", ariaLabel: this.isFolded ? "Hiện bảng Mê Trận" : "Ẩn bảng Mê Trận" });
    fold.addEventListener("click", () => { this.isFolded = !this.isFolded; this.draw(); });
    this.board.classList.toggle("folded", this.isFolded);
    if (this.isFolded) return this.board.replaceChildren(fold);
    const link = (words: string, left: number, done: () => void): HTMLElement => { const one = at(make("button", "maze-link", words), left, 14, 78, 22); one.type = "button"; one.addEventListener("click", done); return one; };
    const more = (name: string, top: number, what: "Skip" | "Recover"): HTMLElement => {
      const one = at(make("button", "maze-add"), 150, top, 18, 18);
      Object.assign(one, { type: "button", ariaLabel: `Tăng 1 lần ${name}` });
      hint(one, () => make("p", "", `Tăng 1 lần ${name}`));
      one.addEventListener("click", () => this.ask(`Xác nhận tiêu hao ${EXTRA_GOLD} vàng tăng 1 lần ${name}?`, () => this.do(maze.more(what))));
      return one;
    };
    const quit = at(make("button", "maze-quit"), 80, 498, 50, 53);
    Object.assign(quit, { type: "button", ariaLabel: "Rời Mê Trận" });
    quit.addEventListener("click", () => this.ask("Xác nhận rời khỏi Mê Trận?", () => this.do(maze.goOut())));
    const heal = press("Hồi phục", [10, 508, 60, 22], "main", () => {
      if (run.heals <= 0) return this.tell("Đã hết số lần Hồi phục.");
      this.ask("Xác nhận hồi phục toàn bộ HP?", () => maze.heal());
    });
    const title = (words: string, top: number): HTMLElement => line(words, [0, top, 200, 22], { size: 16, align: "center" });
    const count = (words: string, top: number): HTMLElement => line(words, [30, top, 118, 18], { align: "center" });
    this.board.replaceChildren(fold, link("Loại", 20, () => this.read("Loại", EVENTS.map(([name, about]) => `${name}: ${about}`).join("\n"))), link("H.Dẫn", 110, () => this.read("Cách Chơi", HOW)),
      at(make("div", "well"), 0, 40, 200, 80), title("Trạng thái", 43), ...run.blessings.slice(0, 4).map((id, index) => this.blessing(id, 40 + index * 32)), line(`Số lần hành động: ${run.actions}`, [10, 98, 180, 18], { align: "center" }),
      at(make("div", "well"), 0, 122, 200, 65), title("Vật phẩm dùng", 124), count(`Bỏ qua: ${run.skips}`, 145), more("Bỏ qua", 145, "Skip"), count(`Hồi phục: ${run.heals}`, 165), more("Hồi phục", 165, "Recover"),
      at(make("div", "well"), 0, 189, 200, 298), title("Bản đồ nhỏ", 190), at(make("div", "maze-ground", ...Array.from({ length: CELLS }, (_, cell) => at(make("i", `maze-cell ${cellLook(cell, run)}`), (cell % COLUMNS) * CELL, Math.floor(cell / COLUMNS) * CELL, CELL, CELL))), 12, 217, 176, 264),
      quit, heal);
  }
  private blessing(id: number, left: number): HTMLElement {
    const one = at(make("div", "maze-blessing"), left, 65, 30, 30);
    hint(one, () => make("p", "", BLESSINGS[id] ?? ""));
    return one;
  }
  private read(title: string, words: string): void {
    dropWindow(this.words);
    const close = (): void => { dropWindow(this.words); this.words = undefined; };
    this.words = originalWindow(title, { width: 450, height: 400 }, close, at(make("div", "well maze-rules", words), 10, 45, 430, 335));
    showWindow(this.ui, this.words);
  }
  /** The window of the event stays the same while nothing about it changes. */
  private drawEvent(): void {
    const { event, quiz } = this.maze;
    const next = quiz ? `quiz${quiz.answered}` : event ? `event${event}` : "";
    if (next === this.shown) return;
    this.shown = next;
    dropWindow(this.box);
    this.box = quiz ? this.quizBox(quiz.questions[quiz.answered]!, quiz) : event ? this.eventBox(event) : undefined;
    if (this.box) showWindow(this.ui, this.box);
  }
  private hide(): void {
    dropWindow(this.box);
    [this.box, this.shown] = [undefined, ""];
  }
  private eventBox(event: number): HTMLElement {
    const [name, about] = EVENTS[event - 1] ?? ["", ""];
    const skips = canSkip(event);
    return originalWindow("Mê Trận", { width: 340, height: 180 }, () => this.hide(), line(`Tên: ${name}`, [10, 39, 320, 22], { size: 14 }), at(make("p", "maze-about", `Hiệu quả: ${about}`), 10, 64, 320, 80),
      press("Xác nhận", [skips ? 75 : 130, 148, 80, 20], "main", () => this.do(this.maze.confirm())), ...(skips ? [press("Bỏ qua", [217, 148, 70, 20], "main", () => this.do(this.maze.skip()))] : []));
  }
  private quizBox(id: number, { questions, answered, right }: { readonly questions: readonly number[]; readonly answered: number; readonly right: number }): HTMLElement {
    const words = at(make("div", "well maze-rules", "Đang tải câu hỏi…"), 10, 45, 330, 158);
    const choices = LETTERS.map((letter, index) => press(letter, [85 + index * 50, 240, 30, 20], "main", () => { for (const one of choices) one.disabled = true; this.do(this.maze.answer(letter).catch((error: unknown) => { for (const one of choices) one.disabled = false; throw error; })); }));
    answerRow(id).then((row) => { words.textContent = row ? `${row[0]}\n${LETTERS.map((letter, index) => `${letter}: ${row[index + 1]}`).join("\n")}` : "Không có nội dung câu hỏi này."; }).catch(() => { words.textContent = "Chưa tải được câu hỏi."; });
    return originalWindow("Đố Vui", { width: 350, height: 273 }, () => this.hide(), words, line(`Số lượng: ${answered}/${questions.length}`, [60, 212, 120, 18], { align: "center" }), line(`Đáp đúng: ${right}`, [190, 212, 110, 18], { align: "center" }), ...choices);
  }
}
