/** Teacher and students on the page "Sư đồ" of "Giao Lưu". */
import { NEXT_TITLE, STUDENTS, TITLES, type Friends } from "../game/friends.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, askWord, nameInput } from "./ask.ts";
import { line, lines, press, tabsAt } from "./exact.ts";
import { Grid } from "./grid.ts";
import { hint } from "./hover.ts";
import { personLines, type Meeting } from "./personLines.ts";
import { popMenu } from "./popMenu.ts";
import { tabRow } from "./tables.ts";

const LONGEST_NAME = 30;
export class FriendsSchool {
  private page = 0;
  private readonly heads = tabsAt(tabRow("Sư đồ", [{ name: "Sư phụ" }, { name: "Đồ đệ" }], (index) => { this.page = index; for (const draw of this.friends.changed) draw(); }), 16, 67, [38.4, 38.4]);
  private readonly grid = new Grid("Đồ đệ", [20, 115, 400, 235], [["Tên đồ đệ", 133.3], ["Cấp độ hồi báo gần đây", 133.3], ["Tổng kinh nghiệm hồi báo", 133.3]]);
  constructor(private readonly friends: Friends, private readonly session: Session, private readonly meeting: Meeting, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  view(): readonly HTMLElement[] { return [this.heads, ...(this.page === 0 ? this.teacher() : this.students())]; }
  private teacher(): readonly HTMLElement[] {
    const { friends, ui } = this;
    const { teacher } = friends;
    if (!teacher) return [lines("Bạn chưa có sư phụ!", [20, 128, 337, 214]), press("Bái sư", [108.8, 365, 52.2, 23], "plain", () => askWord(ui, "Bái sư", "Tên sư phụ muốn bái: ", nameInput(LONGEST_NAME), (name) => { if (name.trim()) friends.askTeacher(name.trim()); }))];
    const level = numberOf(this.session.self, "level");
    const report = press("Hồi báo", [169, 365, 52.2, 23], "plain", () => friends.report());
    report.disabled = level <= teacher.told;
    return [lines(`Sư phụ của bạn là: ${teacher.name}\nCấp độ hồi báo lần trước: ${teacher.told}\nCấp độ hiện tại: ${level}`, [20, 128, 337, 214]), report,
      press("Thoát", [229.2, 365, 52.2, 23], "plain", () => askBox(ui, "Sư đồ", "Xác nhận xóa sư phụ?", () => friends.leaveTeacher()))];
  }
  private students(): readonly HTMLElement[] {
    const { friends, session: { self }, ui } = this;
    const [title, points] = [numberOf(self, "tl"), numberOf(self, "tp")];
    const next = NEXT_TITLE[title];
    this.grid.fill(friends.students.map(({ id, name, told, points: brought }) => ({
      id, cells: [name, String(told), String(brought)],
      open: (x, y) => popMenu(ui, x, y, personLines(this.meeting, id, name), [["Xóa đồ đệ", () => askBox(ui, "Sư đồ", "Xác nhận xóa đồ đệ này?", () => friends.dismiss(id))]]),
    })));
    const raise = hint(press("Phổ cập", [317, 95, 38.6, 18.2], "green", () => friends.raise(), 11), `Thăng cấp chức nghiệp\nCấp tiếp theo cần ${next?.toLocaleString("vi-VN") ?? ""} điểm chức nghiệp`);
    raise.disabled = next === undefined || points < next;
    return [line(`C.Độ ch.nghiệp:${TITLES[title] ?? TITLES[0]},điểm ch.nghiệp:${points},đồ đệ:${STUDENTS[title] ?? 0}`, [20, 95, 292, 20]), ...(next === undefined ? [] : [raise]), this.grid.element,
      press("Nhận đồ đệ", [169, 361, 52.2, 23], "plain", () => (title > 0
        ? askWord(ui, "Nhận đồ đệ", "Tên đồ đệ muốn thu: ", nameInput(LONGEST_NAME), (name) => { if (name.trim()) friends.askStudent(name.trim()); })
        : this.tell("Bạn vẫn chưa thể nhận đồ đệ!")), 11)];
  }
}
