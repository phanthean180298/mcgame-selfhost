/** "Lời mời của tôi" in the places of the original: a new search (GroupRecruitNewPanel.as, 300 x 330), the running one (GroupRecruitDetailPanel.as, 700 x 430), and its changes (GroupRecruitUpdatePanel.as, 200 x 250). */
import { classOf } from "../game/classes.ts";
import { numberOf } from "../game/hero.ts";
import { clock, goalOf, lastTime, MOST_MEMBERS, whyNotAt, whyNotOpen, type Line, type Mine, type Person, type Recruit } from "../game/recruit.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, showBox } from "./ask.ts";
import { coloured } from "./colouredWords.ts";
import { at, make } from "./dom.ts";
import { fill, line, press } from "./exact.ts";
import { Grid, type GridRow } from "./grid.ts";
import { dropWindow, originalWindow, showWindow } from "./original.ts";
import { personLines, type Meeting } from "./personLines.ts";
import { popMenu } from "./popMenu.ts";
import { goalPick, numbers, timePick } from "./recruitParts.ts";

/** The highest level of our server; the original stops at 150. */
const HIGHEST = 170;
const START: readonly [number, number] = [30, 140];
const [HEAD, TITLE] = [{ align: "center", tag: "h3", size: 14 }, { align: "center", tag: "h3", size: 14, bold: true }] as const;
const LEADER = "#60ff00";

export class RecruitRoom {
  private box: HTMLElement | undefined;
  private side: HTMLElement | undefined;
  private forget: () => void = () => undefined;
  private readonly members = new Grid("Đang mời", [20, 220, 185, 150], [["Tên", 61.7], ["Cấp độ", 49.3], ["Gia tộc", 74]]);
  private readonly asking = new Grid("Đang xin gia nhập", [495, 80, 185, 290], [["Tên", 51.4], ["Cấp độ", 44.8], ["Gia tộc", 56.1], ["", 32.7]]);
  constructor(private readonly session: Session, private readonly recruit: Recruit, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly meeting: Meeting) {
    for (const { element } of [this.members, this.asking]) element.classList.add("middle");
  }

  open(): void {
    this.close();
    this.run(this.recruit.refresh().then(() => { if (this.recruit.mine) this.openRunning(); else this.openNew(); }), "Chưa xem được lời mời của bạn.");
  }
  private run(asked: Promise<unknown>, failed: string): void { void attempt(this.session, this.tell, asked, failed); }
  private warn(words: string): void { showBox(this.ui, "", words); }
  private close(): void {
    this.forget();
    this.forget = () => undefined;
    this.closeSide();
    dropWindow(this.box);
    this.box = undefined;
  }
  private closeSide(): void { dropWindow(this.side); this.side = undefined; }

  private openNew(): void {
    const levels = numbers([101.5, 182, 60, 22], [201.5, 182, 60, 22], ["Cấp thấp nhất", "Cấp cao nhất"], [HIGHEST, HIGHEST], START);
    const goals = goalPick([90, 39, 171.5, 27], [92, 67, 169.5, 111], (goal) => levels.set(goal.level, levels.values()[1]));
    const time = timePick(101.5, 201.5, 221, 60, lastTime(Date.now()));
    const send = (): void => {
      const [least, most] = levels.values();
      const [hour, minute] = time.values();
      const goal = goals.goal()?.id ?? 0;
      const why = whyNotOpen({ goal, least, most }, numberOf(this.session.self, "level")) ?? whyNotAt(Date.now(), hour, minute);
      if (why) return this.warn(why);
      this.run(this.recruit.open({ goal, least, most, hour, minute }).then(() => { this.close(); if (this.recruit.mine) this.openRunning(); }), "Chưa phát được lời mời.");
    };
    this.box = originalWindow("Lời mời của tôi", { width: 300, height: 330 }, () => this.close(),
      line("Mục tiêu", [10, 40, 78, 20]), goals.view, line("Phạm vi cấp độ", [10, 184, 90, 20]), ...levels.parts, line("--", [168, 184, 28, 20], { align: "center" }),
      line("Thời gian", [10, 231, 90, 20]), ...time.parts, line("*Thời gian đếm ngược lấy mốc thời gian server làm chuẩn", [8, 266, 284, 20], { align: "center" }), press("Phát lời mời", [100, 289, 100, 26], "main", send, 14));
    showWindow(this.ui, this.box);
  }

  private openRunning(): void {
    const { recruit } = this;
    const goal = line("", [20, 109, 185, 20]);
    const time = make("fieldset", "fields");
    time.disabled = true;
    const talk = make("div", "recruit-talk scroll");
    talk.role = "log";
    const words = at(Object.assign(make("input", "field"), { maxLength: 60, ariaLabel: "Kênh mời" }), 225, 359, 199, 21);
    const say = (): void => { const said = words.value.trim(); if (!said) return; words.value = ""; this.run(recruit.say(said), "Chưa gửi được."); };
    words.addEventListener("keydown", ({ key, isComposing }) => { if (key === "Enter" && !isComposing) say(); });
    const [goalEdit, timeEdit] = [press("Sửa", [155, 81, 50, 23], "plain", () => this.edit("goal")), press("Sửa", [155, 145, 50, 23], "plain", () => this.edit("time"))];
    const lead = press("Thăng Nhóm trưởng", [10, 387, 65, 23], "plain", () => this.forChosen("lead"));
    const kick = press("Bỏ lời mời", [150, 387, 65, 23], "plain", () => this.forChosen("kick"));
    const draw = (): void => {
      const { mine } = recruit;
      if (!mine) return this.close();
      fill(goal, goalOf(mine.goal)?.name ?? "", 185);
      time.replaceChildren(...timePick(20, 97, 175, 50, new Date(mine.time)).parts);
      this.members.fill(mine.members.map((one) => ({ ...this.row(one), ...(one.id === mine.leader ? { color: LEADER } : {}) })));
      this.asking.fill(mine.asking.map((one) => { const row = this.row(one); return { ...row, cells: [...row.cells, this.door(one, mine)] }; }));
      talk.replaceChildren(...recruit.said.map((one) => this.said(one)));
      talk.scrollTop = talk.scrollHeight;
      for (const one of [goalEdit, timeEdit, lead, kick]) one.disabled = !recruit.leads;
    };
    this.box = originalWindow("Lời mời của tôi", { width: 700, height: 430 }, () => this.close(),
      at(make("div", "well"), 10, 40, 205, 340), at(make("div", "well"), 225, 40, 250, 340), at(make("div", "well"), 485, 40, 205, 340),
      line("Đang mời", [63, 50, 100, 23], TITLE), line("Mục tiêu", [20, 83, 80, 20]), goal, goalEdit, line("Thời gian", [20, 147, 80, 20]), time, timeEdit, this.members.element, lead, kick,
      line("Kênh mời", [300, 50, 100, 23], TITLE), at(talk, 225, 80, 250, 275), words, press("OK", [425, 356, 50, 23], "plain", say),
      line("Đang xin gia nhập", [510, 50, 155, 23], TITLE), this.asking.element,
      press("Bỏ mời", [410, 387, 65, 23], "plain", () => askBox(this.ui, "", "Bạn xác định có rời khỏi Nhóm mời?", () => this.run(recruit.leave(), "Chưa rời được."))));
    recruit.changed.add(draw);
    this.forget = () => { recruit.changed.delete(draw); recruit.watch(false); };
    recruit.watch(true);
    showWindow(this.ui, this.box);
  }
  private menu(id: string, name: string, x: number, y: number): void { popMenu(this.ui, x, y, personLines(this.meeting, id, name)); }
  private row({ id, name, level, kind }: Person): GridRow { return { id, cells: [name, String(level), classOf(kind)?.name ?? ""], open: (x, y) => this.menu(id, name, x, y) }; }
  private door(one: Person, { members }: Mine): HTMLButtonElement {
    const door = press("Mời", [0, 0, 28, 19], "plain", () => this.run(this.recruit.accept(one.id), "Chưa nhận được người này."));
    door.style.position = "static";
    door.disabled = !this.recruit.leads || members.length >= MOST_MEMBERS;
    return door;
  }
  private said({ id, who, words, time }: Line): HTMLElement {
    if (!who) return make("p", "system", "[Hệ thống]", ...coloured(words));
    const name = Object.assign(make("button", "", `[${who}]`), { type: "button" });
    name.addEventListener("click", ({ clientX, clientY }) => this.menu(id, who, clientX, clientY));
    return make("p", "", name, make("time", "", `[${clock(time)}]`), words);
  }
  private forChosen(what: "lead" | "kick"): void {
    const one = this.recruit.mine?.members.find(({ id }) => id === this.members.chosen);
    const isLead = what === "lead";
    if (!one) return this.warn(isLead ? "Chọn mục tiêu chuyển giao" : "Chọn mục tiêu khai trừ");
    if (one.id === this.session.me) return this.warn(isLead ? "Bạn đã là Nhóm trưởng!" : "Bạn không thể tự khai trừ khỏi nhóm!");
    askBox(this.ui, "", isLead ? `Xác nhận để '${one.name}' thăng làm nhóm trưởng?` : `Xác nhận khai trừ '${one.name}' khỏi nhóm?`, () => this.run(isLead ? this.recruit.lead(one.id) : this.recruit.kick(one.id), "Chưa thực hiện được."));
  }
  private edit(what: "goal" | "time"): void {
    this.closeSide();
    const isGoal = what === "goal";
    const ask = (words: string, news: Parameters<Recruit["change"]>[0]): void => askBox(this.ui, "", words, () => { this.closeSide(); this.run(this.recruit.change(news), "Chưa sửa được."); });
    const goals = goalPick([10, 71, 180, 27], [10, 101, 180, 102]);
    const time = timePick(10, 110, 118, 60, lastTime(Date.now()));
    const done = (): void => {
      if (isGoal) {
        const goal = goals.goal();
        return goal ? ask(`Xác nhận đổi yêu cầu nhóm thành: ${goal.name}?`, { goal: goal.id }) : this.warn("Chọn yêu cầu Nhóm cụ thể!");
      }
      const [hour, minute] = time.values();
      const why = whyNotAt(Date.now(), hour, minute);
      if (why) return this.warn(why);
      ask(`Xác nhận đổi thời gian chờ thành: ${hour} giờ ${minute} phút?`, { hour, minute });
    };
    this.side = originalWindow("Sửa lời mời", { width: 200, height: 250 }, () => this.closeSide(), line(isGoal ? "Yêu cầu nhóm" : "Thời gian hẹn trước", [20, 40, 160, 23], HEAD), ...(isGoal ? [goals.view] : time.parts),
      press("OK", [28, 217, 65, 23], "plain", done), press("Hủy", [108, 217, 65, 23], "plain", () => this.closeSide()));
    showWindow(this.ui, this.side);
  }
}
