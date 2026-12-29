/** "Giao Lưu", the people one knows, in the places of the original (IMPanel): tables, small buttons to add and to drop, and a list of deeds on a line. */
import "./friendsPanel.css";
import { classOf } from "../game/classes.ts";
import { BLACK, contactsOf, ENEMY, FRIEND, isNear, MOST_IN_TEAM, SWORN, type Friends, type Kind, type Relation, type Team } from "../game/friends.ts";
import type { Session } from "../game/session.ts";
import { askBox, askWord, attempt, nameInput, showBox } from "./ask.ts";
import { make } from "./dom.ts";
import { press, tabsAt } from "./exact.ts";
import { FriendsLove } from "./friendsLove.ts";
import { FriendsSchool } from "./friendsSchool.ts";
import { Grid, type GridRow, type Head } from "./grid.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { personLines, strangerLines, type Meeting as Person } from "./personLines.ts";
import { USES, useButton } from "./personUses.ts";
import { popMenu } from "./popMenu.ts";
import { tabRow } from "./tables.ts";

const LONGEST_NAME = 30;
const TABS = ["Bạn bè", "Xấu", "Liên hệ", "Sư đồ", "H.nhân", "Kẻ thù", "Nhóm", "Kết bái"] as const;
type Page = (typeof TABS)[number];
interface Words { readonly none: string; readonly title: string; readonly name: string; drop(one: Relation): string }
const WORDS: Readonly<Record<Kind, Words>> = {
  [FRIEND]: { none: "Bạn chưa chọn tên người chơi trong danh sách bạn bè.", name: "Tên người chơi: ", title: "Kết thành bạn", drop: ({ name, near }) => `Bạn xác nhận muốn xóa bạn ${name} có điểm thân mật là ${near} ra khỏi danh sách bạn bè của bạn?` },
  [BLACK]: { none: "Bạn chưa chọn tên người chơi trong danh sách đen.", name: "Tên người chơi: ", title: "Đưa vào danh sách đen", drop: ({ name }) => `Xác nhận xóa người chơi: ${name} ra khỏi danh sách đen?` },
  [ENEMY]: { none: "Bạn chưa chọn tên người chơi trong danh sách kẻ thù.", name: "Tên kẻ thù: ", title: "Thêm kẻ thù", drop: ({ name }) => `Xác nhận xóa kẻ thù: ${name} ra khỏi danh sách kẻ thù?` },
};
const MIDDLE: readonly Head[] = [["Nghề", 60], ["Cấp", 50], ["Trạng thái", 50]];
const TABLE = [28, 78, 384, 274] as const;
const LIST = [15, 62, 403, 289] as const;
/** What the window needs of the map and of the other windows. */
export interface Meeting extends Person {
  readonly map: () => number;
  readonly mapName: () => string;
  readonly spot: () => readonly [number, number] | undefined;
  walk(x: number, y: number): void;
  join(leader: string): void;
  marry(): void;
  log(): void;
}

export class FriendsPanel {
  private box: HTMLElement | undefined;
  private page: Page = "Bạn bè";
  private teams: readonly Team[] = [];
  private readonly body = make("div", "friends-page");
  private readonly friendGrid = new Grid("Bạn bè", TABLE, [["Bạn bè", 99], ...MIDDLE, ["Điểm thân mật", 60], ["Bạn bè", 65]]);
  private readonly blackList = new Grid("Danh sách đen", LIST, [["", 403]]);
  private readonly talkList = new Grid("Liên hệ", LIST, [["", 403]]);
  private readonly enemyGrid = new Grid("Kẻ thù", TABLE, [["Kẻ thù", 164], ...MIDDLE, ["Vật phẩm phục thù", 60]]);
  private readonly teamGrid = new Grid("Lập nhóm", TABLE, [["Kênh", 40], ["Bản đồ", 70], ["ID nhóm trưởng", 68.5], ["Cấp nhóm trưởng", 68.5], ["Số người trong nhóm", 68.5], ["Tọa độ", 68.5]], () => this.drawAsk());
  private readonly swornGrid = new Grid("Kết bái", [28, 78, 384, 304], [["Người yêu", 159], ...MIDDLE, ["Điểm thân mật", 65]]);
  private readonly askTeam = press("Mời", [20, 365, 70, 23], "plain", () => this.joinTeam());
  private readonly school: FriendsSchool;
  private readonly love: FriendsLove;
  private readonly redraw = (): void => this.draw();
  constructor(private readonly friends: Friends, private readonly session: Session, private readonly meeting: Meeting, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.school = new FriendsSchool(friends, session, meeting, ui, tell);
    this.love = new FriendsLove(session, meeting);
  }

  toggle(): void {
    if (this.box) return this.close();
    this.page = "Bạn bè";
    const heads = tabsAt(tabRow("Giao Lưu", TABS.map((name) => ({ name })), (index) => { this.page = TABS[index]!; this.draw(); this.load(); }), 25, 40, TABS.map(() => 49));
    this.box = originalWindow("Giao Lưu", { width: 440, height: 415 }, () => this.close(), at(make("div", "area"), 10, 60, 420, 340), heads, this.body);
    this.box.classList.add("friends");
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
    if (page === "Liên hệ") return;
    if (page === "H.nhân") return void this.love.load(this.redraw);
    const asked = page === "Sư đồ" ? friends.loadStudents() : page === "Nhóm" ? friends.teams(this.meeting.map()).then((teams) => { this.teams = teams; this.draw(); }) : friends.load();
    void attempt(this.session, this.tell, asked, "Chưa tải được danh sách, hãy thử lại sau.");
  }
  private draw(): void { if (this.box) this.body.replaceChildren(...this.view()); }
  private view(): readonly HTMLElement[] {
    const log = press("Chat log", [20, 365, 70, 23], "plain", () => this.meeting.log());
    const rim = (height = 290): HTMLElement => at(make("div", "well"), 20, 70, 400, height);
    switch (this.page) {
      case "Bạn bè": return [rim(), this.people(this.friendGrid, FRIEND), ...this.changers(this.friendGrid, FRIEND), log];
      case "Xấu": return [this.people(this.blackList, BLACK), ...this.changers(this.blackList, BLACK), log];
      case "Liên hệ": return [this.talks(), log];
      case "Sư đồ": return [...this.school.view(), log];
      case "H.nhân": return [...this.love.view(), log];
      case "Kẻ thù": return [rim(), this.people(this.enemyGrid, ENEMY), ...this.changers(this.enemyGrid, ENEMY), log];
      case "Nhóm": return [rim(), ...this.groups()];
      case "Kết bái": return [rim(320), this.sworn()];
    }
  }

  private middle({ job, level, online }: Relation): readonly string[] { return [online ? classOf(job)?.name ?? "" : "", online && level > 0 ? String(level) : "", online ? "Online" : "Offline"]; }
  private people(grid: Grid, kind: Kind): HTMLElement {
    const { meeting, session, tell, ui } = this;
    const uses = (one: Relation): HTMLElement => make("span", "friend-uses", ...[USES.seek, USES.track, ...(kind === FRIEND ? [USES.flower] : [USES.egg, USES.raving])].map((use) => useButton(session, ui, use, one.name, tell)));
    grid.fill(this.friends.relations.filter((one) => one.kind === kind || (kind === FRIEND && one.kind === SWORN)).map((one): GridRow => ({
      id: String(one.id),
      cells: kind === BLACK ? [one.name] : [one.name, ...this.middle(one), ...(kind === FRIEND ? [String(one.near)] : []), uses(one)],
      open: (x, y) => {
        const all = personLines(meeting, one.other, one.name);
        popMenu(ui, x, y, [...(kind === BLACK ? all.slice(-1) : all), ["Trục xuất", () => this.askDrop(one, kind)]]);
      },
    })));
    return grid.element;
  }
  private changers(grid: Grid, kind: Kind): readonly HTMLElement[] {
    const { friends, ui } = this;
    const small = (name: string, look: string, left: number, act: () => void): HTMLElement => {
      const element = at(Object.assign(make("button", look), { type: "button", ariaLabel: name, title: name }), left, 365, 20, 20);
      element.addEventListener("click", act);
      return element;
    };
    return [
      small("Thêm", "plus", 125, () => askWord(ui, WORDS[kind].title, WORDS[kind].name, nameInput(LONGEST_NAME), (name) => { if (name.trim()) friends.add(name.trim(), kind); })),
      small("Xóa", "plus less", 153, () => {
        const one = friends.relations.find(({ id }) => String(id) === grid.chosen);
        if (one) this.askDrop(one, kind);
        else showBox(ui, "Giao Lưu", WORDS[kind].none);
      }),
    ];
  }
  private askDrop(one: Relation, kind: Kind): void { askBox(this.ui, "Giao Lưu", WORDS[kind].drop(one), () => this.friends.drop(one.id)); }
  private talks(): HTMLElement {
    this.talkList.fill(contactsOf(this.session.said).map(({ id, name }) => ({ id: id || name, cells: [name], open: (x, y) => popMenu(this.ui, x, y, id ? strangerLines(this.meeting, id, name) : [["Chat mật", () => this.meeting.whisper(name)], ["Kết bạn", () => this.meeting.befriend(name)]]) })));
    return this.talkList.element;
  }
  private sworn(): HTMLElement {
    this.swornGrid.fill(this.friends.relations.filter(({ kind }) => kind === SWORN).map((one) => ({
      id: String(one.id), cells: [one.name, ...this.middle(one), String(one.near)], open: (x, y) => popMenu(this.ui, x, y, personLines(this.meeting, one.other, one.name)),
    })));
    return this.swornGrid.element;
  }

  private groups(): readonly HTMLElement[] {
    this.teamGrid.fill(this.teams.map(({ leader, name, level, count, line, spot }) => ({
      id: leader, cells: [`${line ?? this.session.channel}Kênh`, this.meeting.mapName(), name, String(level), String(count), spot ? `(${spot.join(",")})` : ""],
      ...(spot ? { open: (x: number, y: number) => popMenu(this.ui, x, y, [["Tìm nhóm", () => { if (this.isHere(line)) this.meeting.walk(...spot); }]]) } : {}),
    })));
    this.drawAsk();
    return [this.teamGrid.element, this.askTeam, press("Làm mới", [260, 365, 70, 23], "plain", () => this.load()), press("Đóng", [340, 365, 70, 23], "plain", () => this.close())];
  }
  private get team(): Team | undefined { return this.teams.find(({ leader }) => leader === this.teamGrid.chosen); }
  private drawAsk(): void { this.askTeam.disabled = !this.team || this.team.count >= MOST_IN_TEAM || this.team.leader === this.session.me; }
  /** Says to which channel to go when the group is on another one. */
  private isHere(line: number | undefined): boolean {
    const isHere = line === undefined || line === this.session.channel;
    if (!isHere) showBox(this.ui, "Lập nhóm", `Vui lòng chuyển sang kênh ${line}`);
    return isHere;
  }
  private joinTeam(): void {
    const { team } = this;
    if (!team || !this.isHere(team.line)) return;
    if (!isNear(this.meeting.spot(), team.spot)) return showBox(this.ui, "Lập nhóm", "Bạn cách nhóm quá xa, không thể gia nhập");
    this.meeting.join(team.leader);
  }
}
