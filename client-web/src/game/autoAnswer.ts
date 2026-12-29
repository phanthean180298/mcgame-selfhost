/** The answers a player gives in private talks while away. As in the original they last until the page is closed. */
export interface Answer { readonly words: string; readonly isOwn: boolean }
export const MOST_ANSWERS = 5;
export const LONGEST_ANSWER = 30;
/** What goes out while no answer is chosen. */
export const UNCHOSEN = "Đối phương tạm thời không thể trả lời! (Hệ thống)";
/** The same person gets no second answer this soon, so two players who are both away do not answer each other for ever. */
const QUIET = 60_000;

export class AutoAnswers {
  isOn = false;
  all: readonly Answer[] = ["Giờ mình bận, gặp sau nhé!", "Đang đào khoáng, đừng làm phiền!", "Đi ăn rồi, lát gặp nhé!"].map((words) => ({ words, isOwn: false }));
  chosen: number | undefined;
  private readonly answered = new Map<string, number>();

  /** Tells what is wrong with new words, or adds them. */
  add(words: string): string | undefined {
    if (this.all.length >= MOST_ANSWERS) return "Chỉ được thiết lập tối đa 5 tin!";
    if (!words) return "Vui lòng điền thông tin!";
    if (words.length > LONGEST_ANSWER) return "Nội dung quá dài, vui lòng đảm bảo giới hạn 30 ký tự!";
    this.all = [...this.all, { words, isOwn: true }];
    return undefined;
  }
  /** Tells why the chosen words cannot go away, or takes them away. */
  drop(): string | undefined {
    const { chosen } = this;
    if (chosen === undefined) return "Vui lòng chọn thông tin cần xóa!";
    if (!this.all[chosen]?.isOwn) return "Không thể xóa thông tin mặc định!";
    this.all = this.all.filter((_, index) => index !== chosen);
    this.chosen = undefined;
    return undefined;
  }
  /** What this person hears now, if anything. */
  answerFor(person: string, now = Date.now()): string | undefined {
    if (!this.isOn || now - (this.answered.get(person) ?? -Infinity) < QUIET) return undefined;
    this.answered.set(person, now);
    return this.chosen === undefined ? UNCHOSEN : this.all[this.chosen]?.words ?? UNCHOSEN;
  }
}
