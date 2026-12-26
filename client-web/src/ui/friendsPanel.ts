/** The people one knows, in the places of the original: friends, the black list, last talks, teacher and students, enemies, groups. */
import "./friendsPanel.css";
import { classOf } from "../game/classes.ts";
import { BLACK, contactsOf, ENEMY, FRIEND, NEXT_TITLE, STUDENTS, SWORN, TITLES, type Friends, type Kind, type Relation, type Team } from "../game/friends.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, nameInput } from "./ask.ts";
import { askWords, named } from "./askWords.ts";
import { make } from "./dom.ts";
import { button } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { isUpright, tabRow, table } from "./tables.ts";

const LONGEST_NAME = 30;
const [FRIENDS, BLACKS, TALKS, SCHOOL, , ENEMIES, TEAMS, BOUND] = [0, 1, 2, 3, 4, 5, 6, 7];
const KINDS: Readonly<Record<number, Kind>> = { [FRIENDS!]: FRIEND, [BLACKS!]: BLACK, [ENEMIES!]: ENEMY };
interface Words { readonly empty: string; readonly add: string; readonly addTitle: string; drop(one: Relation): string }
const WORDS: Readonly<Record<Kind, Words>> = {
  [FRIEND]: { empty: "Bạn chưa kết bạn với ai.", add: "Thêm bạn", addTitle: "Kết thành bạn", drop: ({ name, near }) => `Bạn xác nhận muốn xóa bạn ${name} có điểm thân mật là ${near} ra khỏi danh sách bạn bè của bạn?` },
  [BLACK]: { empty: "Danh sách đen đang trống.", add: "Thêm", addTitle: "Đưa vào danh sách đen", drop: ({ name }) => `Xác nhận xóa người chơi: ${name} ra khỏi danh sách đen?` },
  [ENEMY]: { empty: "Bạn chưa có kẻ thù nào.", add: "Thêm", addTitle: "Thêm kẻ thù", drop: ({ name }) => `Xác nhận xóa kẻ thù: ${name} ra khỏi danh sách kẻ thù?` },
};
export interface Meeting { readonly map: () => number; whisper(name: string): void; join(leader: string): void; marry(): void; info(id: string): void }

export class FriendsPanel {
  private box: HTMLElement | undefined;
  private page = FRIENDS!;
  private chosen = "";
  private teams: readonly Team[] = [];
  private readonly list = make("div", "scroll list");
  private readonly presses = make("div", "presses");
  private readonly redraw = (): void => this.draw();
  constructor(private readonly friends: Friends, private readonly session: Session, private readonly meeting: Meeting, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    const tabs = tabRow("Giao lưu", [
      { name: "Bạn bè" }, { name: "Xấu" }, { name: "Liên hệ" }, { name: "Sư đồ" }, { name: "H.nhân", opens: () => this.meeting.marry() }, { name: "Kẻ thù" }, { name: "Nhóm" }, { name: "Kết bái" },
    ], (index) => { this.page = index; this.chosen = ""; this.draw(); this.load(); });
    this.page = FRIENDS!;
    this.chosen = "";
    this.box = originalWindow("Giao Lưu", isUpright() ? { width: 330, height: 440 } : { width: 440, height: 415 }, () => this.close(), at(tabs, isUpright() ? 15 : 25, 40), make("div", "area", this.list), this.presses);
    this.box.classList.add("friends");
    this.box.classList.toggle("narrow", isUpright());
    this.friends.changed.add(this.redraw);
    this.session.chatChanged.add(this.redraw);
    showWindow(this.ui, this.box);
    this.draw();
    this.load();
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.friends.changed.delete(this.redraw);
    this.session.chatChanged.delete(this.redraw);
  }
  private load(): void {
    const { friends, page } = this;
    if (page === TALKS) return;
    const asked = page === SCHOOL ? friends.loadStudents() : page === TEAMS ? friends.teams(this.meeting.map()).then((teams) => { this.teams = teams; this.draw(); }) : friends.load();
    void attempt(this.session, this.tell, asked, "Chưa tải được danh sách, hãy thử lại sau.");
  }
  private draw(): void {
    const kind = KINDS[this.page];
    if (kind) this.drawPeople(kind);
    else if (this.page === TALKS) this.drawTalks();
    else if (this.page === SCHOOL) this.drawSchool();
    else if (this.page === BOUND) this.drawBound();
    else this.drawTeams();
  }
  private show(names: readonly string[], lines: readonly HTMLTableRowElement[], empty: string, ...above: readonly HTMLElement[]): void {
    this.list.replaceChildren(...above, lines.length === 0 ? make("p", "soft empty", empty) : table(names, lines));
  }
  private line(id: string, name: string, ...rest: readonly string[]): HTMLTableRowElement {
    const press = Object.assign(make("button", "leaf", name), { type: "button", ariaPressed: String(id === this.chosen) });
    const line = make("tr", "", make("td", "", press), ...rest.map((words) => make("td", "", words)));
    if (id === this.chosen) line.ariaCurrent = "true";
    line.addEventListener("click", () => { this.chosen = id; this.draw(); });
    return line;
  }
  /** A button for the chosen line. It is grey while none is chosen. */
  private need(on: boolean, press: HTMLButtonElement): HTMLButtonElement { return Object.assign(press, { disabled: !on }); }

  private drawPeople(kind: Kind): void {
    const words = WORDS[kind];
    const all = this.friends.relations.filter((one) => one.kind === kind);
    const one = all.find(({ id }) => String(id) === this.chosen);
    const lines = all.map((person) => {
      const line = this.line(String(person.id), person.name, classOf(person.job)?.name ?? "", person.level > 0 ? String(person.level) : "", person.online ? "Online" : "Offline", ...(kind === FRIEND ? [String(person.near)] : []));
      line.classList.toggle("off", !person.online);
      return line;
    });
    if (kind === BLACK) this.show(["Tên"], all.map((person) => this.line(String(person.id), person.name)), words.empty);
    else this.show(["Tên", "Nghề", "Cấp", "Trạng thái", ...(kind === FRIEND ? ["Thân mật"] : [])], lines, words.empty);
    this.presses.replaceChildren(
      ...(kind === BLACK ? [] : [this.need(one?.online === true, button("Nhắn tin", "plain", () => one && this.talkTo(one.name)))]),
      this.need(one !== undefined, button("Xóa", "plain", () => one && askBox(this.ui, "Giao Lưu", words.drop(one), "Xóa", () => this.friends.drop(one.id)))),
      button(words.add, "main", () => this.askName(words.addTitle, "Tên người chơi", (name) => this.friends.add(name, kind))),
    );
  }
  private drawTalks(): void {
    const names = contactsOf(this.session.said);
    this.show(["Tên"], names.map((name) => this.line(name, name)), "Bạn chưa nhắn tin riêng với ai.");
    const isChosen = names.includes(this.chosen);
    this.presses.replaceChildren(this.need(isChosen, button("Nhắn tin", "plain", () => this.talkTo(this.chosen))), this.need(isChosen, button("Kết bạn", "main", () => this.friends.add(this.chosen, FRIEND))));
  }
  private drawSchool(): void {
    const { friends, session: { self } } = this;
    const { teacher, students } = friends;
    const [level, title, points] = [numberOf(self, "level"), numberOf(self, "tl"), numberOf(self, "tp")];
    const next = NEXT_TITLE[title];
    const about = make("div", "school",
      ...(teacher ? [make("p", "", "Sư phụ của bạn là: ", make("b", "", teacher.name)), make("p", "soft", `Cấp độ hồi báo lần trước: ${teacher.told}. Cấp độ hiện tại: ${level}`)] : [make("p", "", "Bạn chưa có sư phụ!")]),
      make("p", "", `C.Độ ch.nghiệp: ${TITLES[title] ?? TITLES[0]}, điểm ch.nghiệp: ${points.toLocaleString("vi-VN")}, đồ đệ: ${students.length}/${STUDENTS[title] ?? 0}`),
      ...(next ? [make("p", "soft", `Cấp tiếp theo cần ${next.toLocaleString("vi-VN")} điểm chức nghiệp`)] : []));
    this.show(["Tên đồ đệ", "Cấp hồi báo", "Tổng kinh nghiệm"], students.map(({ id, name, told, points: brought }) => this.line(id, name, String(told), brought.toLocaleString("vi-VN"))), "Bạn chưa có đồ đệ.", about);
    const student = students.find(({ id }) => id === this.chosen);
    this.presses.replaceChildren(
      ...(teacher
        ? [this.need(level > teacher.told, button("Hồi báo", "main", () => friends.report())), button("Thoát sư môn", "plain", () => askBox(this.ui, "Sư đồ", "Xác nhận xóa sư phụ?", "Thoát", () => friends.leaveTeacher()))]
        : [button("Bái sư", "main", () => this.askName("Bái sư", "Tên sư phụ muốn bái", (name) => friends.askTeacher(name)))]),
      ...(next ? [this.need(points >= next, button("Thăng cấp", "plain", () => friends.raise()))] : []),
      this.need(student !== undefined, button("Xóa đồ đệ", "plain", () => student && askBox(this.ui, "Sư đồ", `Xác nhận xóa đồ đệ ${student.name}?`, "Xóa", () => friends.dismiss(student.id)))),
      button("Nhận đồ đệ", "plain", () => (title > 0 ? this.askName("Nhận đồ đệ", "Tên đồ đệ muốn thu", (name) => friends.askStudent(name)) : this.tell("Bạn vẫn chưa thể nhận đồ đệ!"))),
    );
  }
  private drawBound(): void {
    const all = this.friends.relations.filter((one) => one.kind === SWORN);
    const one = all.find(({ id }) => String(id) === this.chosen);
    this.show(["Tên", "Nghề", "Cấp", "Trạng thái"], all.map((person) => {
      const line = this.line(String(person.id), person.name, classOf(person.job)?.name ?? "", person.level > 0 ? String(person.level) : "", person.online ? "Online" : "Offline");
      line.classList.toggle("off", !person.online);
      return line;
    }), "Bạn chưa kết bái với ai.");
    this.presses.replaceChildren(this.need(one?.online === true, button("Nhắn tin", "plain", () => one && this.talkTo(one.name))), this.need(one !== undefined, button("Thông tin", "plain", () => one && this.meeting.info(one.other))));
  }
  private drawTeams(): void {
    this.show(["Nhóm trưởng", "Cấp", "Số người"], this.teams.map(({ leader, name, level, count }) => this.line(leader, name, String(level), String(count))), "Chưa có nhóm nào trên bản đồ này.");
    this.presses.replaceChildren(button("Làm mới", "plain", () => this.load()), this.need(this.teams.some(({ leader }) => leader === this.chosen && leader !== this.session.me), button("Xin vào nhóm", "main", () => this.meeting.join(this.chosen))));
  }
  private talkTo(name: string): void { this.close(); this.meeting.whisper(name); }
  private askName(title: string, words: string, done: (name: string) => void): void {
    const input = nameInput(LONGEST_NAME);
    askWords(this.ui, title, "Đồng ý", [named(words, input)], () => {
      const name = input.value.trim();
      if (!name) return "Hãy điền tên người chơi.";
      done(name);
      return undefined;
    });
  }
}
