/** "Mời nhóm" in the places of the original (GroupRecruitPanel.as, 700 x 430): the filter at the left, the groups that look for people at the right. */
import "./recruitPanel.css";
import { clock, fitting, goalOf, lastTime, LEAST_LEVEL, nextTime, type Recruit, type Room } from "../game/recruit.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { at, make } from "./dom.ts";
import { box, line, press } from "./exact.ts";
import { button } from "./frame.ts";
import { dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { goalPick, numbers, timePick } from "./recruitParts.ts";
import { RecruitRoom } from "./recruitRoom.ts";
import { table } from "./tables.ts";

const ON_PAGE = 10;
const HIGHEST = 170;
const HEAD = "#ffe98a";

export class RecruitPanel {
  private box: HTMLElement | undefined;
  private rooms: readonly Room[] = [];
  private blocked = false;
  private page = 0;
  private readonly list = make("div", "recruit-rooms");
  private readonly pages = pager((step) => { this.page += step; this.draw(); });
  private readonly room: RecruitRoom;

  constructor(private readonly session: Session, private readonly recruit: Recruit, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly person: (id: string, name: string) => void) {
    this.room = new RecruitRoom(session, recruit, ui, tell, person);
  }
  open(): void {
    if (this.box) return this.close();
    if (numberOf(this.session.self, "level") < LEAST_LEVEL) return this.tell(`Người chơi cấp ${LEAST_LEVEL} trở lên mới được mời nhóm!`);
    const levels = numbers([20, 296, 59, 22], [115, 296, 58, 22], ["Cấp thấp nhất", "Cấp cao nhất"], [HIGHEST, HIGHEST], [LEAST_LEVEL, HIGHEST]);
    const goals = goalPick([20, 101, 180, 25], [20, 130, 180, 140], (goal) => { if (goal) levels.set(goal.level, levels.values()[1]); });
    const time = timePick(20, 115, 348, 58, lastTime(Date.now()));
    let every = true;
    const drawEvery = (): HTMLElement => {
      goals.enable(!every);
      return box("Toàn bộ yêu cầu", [75, 79, 126, 20], every, () => { every = !every; const next = drawEvery(); tick.replaceWith(next); tick = next; }, 11);
    };
    let tick = drawEvery();
    const find = (): void => {
      const [least, most] = levels.values();
      if (most < least) return this.tell("Cấp độ cao nhất thấp hơn mức tối thiểu!");
      const goal = goals.goal()?.id;
      const until = nextTime(Date.now(), ...time.values()) + 60_000;
      this.load((rooms) => fitting(rooms, { least, most, until, ...(every ? {} : { kind: goals.kind(), ...(goal === undefined ? {} : { goal }) }) }));
    };
    this.box = originalWindow("Mời nhóm", { width: 700, height: 430 }, () => this.close(),
      at(make("div", "well"), 10, 40, 200, 345), at(make("div", "well"), 218, 40, 472, 345),
      line("Tìm nhóm", [60, 46, 100, 23], { align: "center", color: HEAD, tag: "h3", size: 14 }), line("Mục tiêu", [20, 80, 55, 20]), tick, ...goals.parts,
      line("Phạm vi cấp độ", [20, 275, 120, 20]), ...levels.parts, line("--", [84, 297, 26, 20], { align: "center" }), line("Thời gian trễ nhất", [20, 326, 153, 20]), ...time.parts,
      line("Mời nhóm", [404, 46, 100, 23], { align: "center", color: HEAD, tag: "h3", size: 14 }), at(this.list, 228, 76, 452, 278), at(this.pages.view, 379, 357, 150, 23),
      press("Làm mới", [616, 357, 64, 23], "plain", () => this.load()), press("Tìm", [76, 390, 60, 25], "plain", find), press("Lời mời của tôi", [580, 390, 110, 25], "plain", () => this.room.open()));
    this.box.classList.add("recruit");
    showWindow(this.ui, this.box);
    this.load();
  }
  /** Those who are in a search see at once who asks and what is said. */
  openMine(): void { this.room.open(); }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
  private load(pick: (rooms: readonly Room[]) => readonly Room[] = (rooms) => rooms): void {
    void attempt(this.session, this.tell, this.recruit.rooms().then(({ rooms, blocked }) => { this.rooms = pick(rooms); this.blocked = blocked; this.page = 0; this.draw(); }), "Chưa lấy được danh sách nhóm.");
  }
  private draw(): void {
    const pages = Math.max(1, Math.ceil(this.rooms.length / ON_PAGE));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.pages.show(this.page, pages);
    const shown = this.rooms.slice(this.page * ON_PAGE, (this.page + 1) * ON_PAGE);
    this.list.replaceChildren(shown.length === 0 ? make("p", "soft empty", "Chưa có nhóm nào đang mời.") : table(["Nhóm trưởng", "Phạm vi cấp", "Mục tiêu", "Thời gian", "Số người", ""], shown.map((room) => this.row(room))));
  }
  private row(room: Room): HTMLTableRowElement {
    const leader = make("button", "leaf", room.leaderName);
    leader.type = "button";
    leader.addEventListener("click", () => this.person(room.leader, room.leaderName));
    const join = button("Xin vào", "plain", () => this.join(room));
    join.disabled = this.blocked;
    const cells = [leader, `${room.least} - ${room.most}`, goalOf(room.goal)?.name ?? "", clock(room.time), `${room.count}/5`, join];
    return make("tr", "", ...cells.map((cell) => make("td", "", cell)));
  }
  private join(room: Room): void {
    if (numberOf(this.session.self, "level") < room.least) return this.tell("Cấp độ của bạn không phù hợp yêu cầu của nhóm, không thể xin gia nhập!");
    void attempt(this.session, this.tell, this.recruit.apply(room.id).then(() => { this.blocked = true; this.draw(); this.tell("Bạn đã xin gia nhập, vui lòng đợi nhóm trưởng đồng ý!"); }), "Chưa xin vào được.");
  }
}
