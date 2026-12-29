/** "Mời nhóm" in the places of the original (GroupRecruitPanel.as, 700 x 430): the filter at the left, the groups that look for people at the right. */
import "./recruitPanel.css";
import { clock, fitting, goalOf, lastTime, LEAST_LEVEL, nextTime, type Recruit, type Room } from "../game/recruit.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { attempt, showBox } from "./ask.ts";
import { at, make } from "./dom.ts";
import { box, line, press } from "./exact.ts";
import { Grid } from "./grid.ts";
import { dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { personLines, type Meeting } from "./personLines.ts";
import { popMenu } from "./popMenu.ts";
import { goalPick, numbers, timePick } from "./recruitParts.ts";
import { RecruitRoom } from "./recruitRoom.ts";

const ON_PAGE = 10;
/** The highest level of our server; the original stops at 150. */
const HIGHEST = 170;
const START: readonly [number, number] = [30, 150];
/** The list can be read again after this. */
const REST = 1000;
const HEAD = { align: "center", tag: "h3", size: 14 } as const;

export class RecruitPanel {
  private box: HTMLElement | undefined;
  private rooms: readonly Room[] = [];
  private blocked = false;
  private page = 0;
  private readonly list = new Grid("Mời nhóm", [228, 81, 452, 274], [["Nhóm trưởng", 100], ["Phạm vi cấp độ", 80], ["Mục tiêu", 85], ["Thời gian", 85], ["Số người", 65], ["", 37]]);
  private readonly pages = pager((step) => { this.page += step; this.draw(); });
  private readonly mine = press("Lời mời của tôi", [617, 390, 65, 25], "plain", () => this.room.open(), 14);
  private readonly room: RecruitRoom;

  constructor(private readonly session: Session, private readonly recruit: Recruit, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly meeting: Meeting) {
    this.room = new RecruitRoom(session, recruit, ui, tell, meeting);
    this.list.element.classList.add("middle");
    recruit.changed.add(() => this.mine.classList.toggle("recruit-news", recruit.hasNews));
  }
  open(): void {
    if (this.box) return this.close();
    if (numberOf(this.session.self, "level") < LEAST_LEVEL) return showBox(this.ui, "", `Người chơi cấp ${LEAST_LEVEL} trở lên mới được mời nhóm!`);
    const levels = numbers([20, 296, 59, 22], [115, 296, 58, 22], ["Cấp thấp nhất", "Cấp cao nhất"], [HIGHEST, HIGHEST], START);
    const goals = goalPick([20, 100, 128, 27], [20, 130, 180, 140], (goal) => levels.set(goal.level, levels.values()[1]));
    const time = timePick(20, 115, 348, 57, lastTime(Date.now()));
    const refresh = press("Refesh", [630, 357, 50, 23], "plain", () => { refresh.disabled = true; setTimeout(() => { refresh.disabled = false; }, REST); this.load(); });
    let every = true;
    const drawEvery = (): HTMLElement => {
      goals.view.disabled = every;
      return box("Toàn bộ yêu cầu", [75, 78, 125, 22], every, () => { every = !every; if (every) levels.set(START[0], levels.values()[1]); const next = drawEvery(); tick.replaceWith(next); tick = next; }, 12, "#1deefb");
    };
    let tick = drawEvery();
    const find = (): void => {
      const [least, most] = levels.values();
      if (most < least) return showBox(this.ui, "", "Cấp độ cao nhất bạn thiết lập thấp hơn mức tối thiểu!");
      const goal = goals.goal()?.id;
      const until = nextTime(Date.now(), ...time.values()) + 60_000;
      this.load((rooms) => fitting(rooms, { least, most, until, ...(every ? {} : { kind: goals.kind(), ...(goal === undefined ? {} : { goal }) }) }));
    };
    this.box = originalWindow("Mời nhóm", { width: 700, height: 430 }, () => this.close(),
      at(make("div", "well"), 10, 40, 200, 345), at(make("div", "well"), 218, 40, 472, 345),
      line("Tìm nhóm", [60, 45, 100, 23], HEAD), line("Mục tiêu", [20, 80, 55, 20]), tick, goals.view,
      line("Phạm vi cấp độ", [20, 276, 120, 20]), ...levels.parts, line("--", [84, 298, 26, 20], { align: "center" }), line("Thời gian trễ nhất", [20, 325, 153, 20]), ...time.parts,
      line("Mời nhóm", [404, 45, 100, 23], HEAD), this.list.element, at(this.pages.view, 379, 357, 150, 23), refresh, press("Tìm", [76, 390, 50, 25], "plain", find, 14), this.mine);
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
    this.list.fill(this.rooms.slice(this.page * ON_PAGE, (this.page + 1) * ON_PAGE).map((room) => ({
      id: String(room.id), cells: [room.leaderName, `${room.least}--${room.most}`, goalOf(room.goal)?.name ?? "", clock(room.time), String(room.count), this.door(room)],
      open: (x, y) => popMenu(this.ui, x, y, personLines(this.meeting, room.leader, room.leaderName)),
    })));
  }
  /** The button of the original that asks the leader to be let in. */
  private door(room: Room): HTMLButtonElement {
    const door = press("Mời", [0, 0, 31, 19], "plain", () => this.join(room));
    door.style.position = "static";
    door.disabled = this.blocked;
    return door;
  }
  private join(room: Room): void {
    if (numberOf(this.session.self, "level") < room.least) return showBox(this.ui, "", "Cấp độ của bạn không phù hợp yêu cầu của nhóm, không thể xin gia nhập!");
    void attempt(this.session, this.tell, this.recruit.apply(room.id).then(() => { this.blocked = true; this.draw(); this.tell("Bạn đã xin gia nhập, vui lòng đợi nhóm trưởng đồng ý!"); }), "Chưa xin vào được.");
  }
}
