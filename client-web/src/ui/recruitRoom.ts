/** "Lời mời của tôi" in the places of the original: a new search (GroupRecruitNewPanel.as, 300 x 330), the running one (GroupRecruitDetailPanel.as, 700 x 430), and its changes (GroupRecruitUpdatePanel.as, 200 x 250). */
import { classOf } from "../game/classes.ts";
import { numberOf } from "../game/hero.ts";
import { clock, goalOf, lastTime, MOST_MEMBERS, whyNotAt, whyNotOpen, type Mine, type Person, type Recruit } from "../game/recruit.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { at, make } from "./dom.ts";
import { fill, line, press } from "./exact.ts";
import { button } from "./frame.ts";
import { dropWindow, originalWindow, showWindow } from "./original.ts";
import { goalPick, numbers, timePick } from "./recruitParts.ts";
import { table } from "./tables.ts";

const HIGHEST = 170;
const HEAD = { align: "center", color: "#ffe98a", tag: "h3", size: 14 } as const;

export class RecruitRoom {
  private box: HTMLElement | undefined;
  private side: HTMLElement | undefined;
  private chosen = "";
  private forget: () => void = () => undefined;
  constructor(private readonly session: Session, private readonly recruit: Recruit, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly person: (id: string, name: string) => void) {}

  open(): void {
    this.close();
    this.run(this.recruit.refresh().then(() => { if (this.recruit.mine) this.openRunning(); else this.openNew(); }), "Chưa xem được lời mời của bạn.");
  }
  private run(asked: Promise<unknown>, failed: string): void { void attempt(this.session, this.tell, asked, failed); }
  private close(): void {
    this.forget();
    this.forget = () => undefined;
    this.closeSide();
    dropWindow(this.box);
    this.box = undefined;
    this.chosen = "";
  }
  private closeSide(): void { dropWindow(this.side); this.side = undefined; }

  private openNew(): void {
    const level = numberOf(this.session.self, "level");
    const levels = numbers([102, 206, 60, 22], [202, 206, 60, 22], ["Cấp thấp nhất", "Cấp cao nhất"], [HIGHEST, HIGHEST], [Math.min(30, level), HIGHEST]);
    const goals = goalPick([92, 39, 170, 25], [92, 68, 170, 128], (goal) => { if (goal) levels.set(goal.level, levels.values()[1]); });
    const time = timePick(102, 202, 236, 60, lastTime(Date.now()));
    const send = (): void => {
      const [least, most] = levels.values();
      const [hour, minute] = time.values();
      const goal = goals.goal()?.id ?? 0;
      const why = whyNotOpen({ goal, least, most }, level) ?? whyNotAt(Date.now(), hour, minute);
      if (why) return this.tell(why);
      this.run(this.recruit.open({ goal, least, most, hour, minute }).then(() => { this.close(); if (this.recruit.mine) this.openRunning(); }), "Chưa phát được lời mời.");
    };
    this.box = originalWindow("Lời mời của tôi", { width: 300, height: 330 }, () => this.close(),
      line("Mục tiêu", [10, 42, 80, 20]), ...goals.parts, line("Phạm vi cấp độ", [10, 207, 90, 20]), ...levels.parts, line("--", [168, 207, 28, 20], { align: "center" }),
      line("Thời gian", [10, 237, 90, 20]), ...time.parts, line("*Thời gian lấy theo giờ của máy chủ", [10, 263, 280, 20], { align: "center", size: 11 }), press("Phát lời mời", [100, 289, 100, 26], "main", send));
    this.box.classList.add("recruit");
    showWindow(this.ui, this.box);
  }

  private openRunning(): void {
    const { recruit } = this;
    const [goal, time] = [line("", [20, 109, 185, 20], { color: "#fffa7a" }), line("", [20, 176, 120, 20], { color: "#fffa7a" })];
    const [members, asking, talk] = [make("div", "recruit-people scroll"), make("div", "recruit-people scroll"), make("div", "recruit-talk scroll")];
    talk.role = "log";
    const edit = [press("Sửa", [155, 81, 50, 23], "plain", () => this.edit("goal")), press("Sửa", [155, 145, 50, 23], "plain", () => this.edit("time"))];
    const [lead, kick] = [press("Thăng trưởng", [10, 387, 95, 25], "plain", () => this.forChosen("lead")), press("Khai trừ", [120, 387, 95, 25], "plain", () => this.forChosen("kick"))];
    const words = at(Object.assign(make("input"), { maxLength: 60, placeholder: "Nói với nhóm", ariaLabel: "Nói với nhóm" }), 226, 357, 196, 22);
    const say = (): void => { const said = words.value.trim(); if (!said) return; words.value = ""; this.run(recruit.say(said), "Chưa gửi được."); };
    words.addEventListener("keydown", ({ key, isComposing }) => { if (key === "Enter" && !isComposing) say(); });
    const draw = (): void => {
      const { mine } = recruit;
      if (!mine) return this.close();
      if (!mine.members.some(({ id }) => id === this.chosen)) this.chosen = "";
      fill(goal, goalOf(mine.goal)?.name ?? "", 185);
      fill(time, clock(mine.time), 120);
      members.replaceChildren(table(["Tên", "Cấp", "Nghề"], mine.members.map((one) => this.member(one, mine, draw))));
      asking.replaceChildren(mine.asking.length === 0 ? make("p", "soft empty", "Chưa có ai xin vào.") : table(["Tên", "Cấp", "Nghề", ""], mine.asking.map((one) => this.asker(one, mine))));
      talk.replaceChildren(...recruit.said.map(({ who, words: said, time: when }) => make("p", who ? "" : "system", `[${clock(when)}] `, ...(who ? [make("b", "", `${who}: `)] : ["[Hệ thống] "]), said)));
      talk.scrollTop = talk.scrollHeight;
      const isOther = recruit.leads && this.chosen !== "" && this.chosen !== this.session.me;
      for (const one of edit) one.disabled = !recruit.leads;
      for (const one of [lead, kick]) one.disabled = !isOther;
    };
    this.box = originalWindow("Lời mời của tôi", { width: 700, height: 430 }, () => this.close(),
      at(make("div", "well"), 10, 40, 205, 340), at(make("div", "well"), 225, 40, 250, 340), at(make("div", "well"), 485, 40, 205, 340),
      line("Đang mời", [62, 48, 100, 23], HEAD), line("Mục tiêu", [20, 83, 80, 20]), goal, edit[0]!, line("Thời gian", [20, 147, 80, 20]), time, edit[1]!, at(members, 18, 208, 189, 164), lead, kick,
      line("Kênh mời", [300, 48, 100, 23], HEAD), at(talk, 229, 76, 242, 276), words, press("Gửi", [425, 356, 48, 24], "plain", say),
      line("Đang xin gia nhập", [510, 48, 156, 23], HEAD), at(asking, 490, 76, 195, 298),
      press("Bỏ mời", [590, 387, 100, 25], "main", () => askBox(this.ui, "Bỏ mời", "Bạn có chắc muốn rời khỏi nhóm mời?", "Đồng ý", () => this.run(recruit.leave(), "Chưa rời được."))));
    this.box.classList.add("recruit");
    recruit.changed.add(draw);
    this.forget = () => recruit.changed.delete(draw);
    draw();
    showWindow(this.ui, this.box);
  }
  private nameOf({ id, name }: Person, act: () => void): HTMLElement {
    const element = make("button", "leaf", name);
    Object.assign(element, { type: "button", ariaPressed: String(id === this.chosen), title: "Bấm đúp để xem người này" });
    element.addEventListener("click", act);
    if (id !== this.session.me) element.addEventListener("dblclick", () => this.person(id, name));
    return element;
  }
  private member(one: Person, { leader }: Mine, draw: () => void): HTMLTableRowElement {
    const name = make("td", "", this.nameOf(one, () => { this.chosen = one.id; draw(); }), ...(one.id === leader ? [Object.assign(make("small", "head", " ★"), { title: "Nhóm trưởng" })] : []));
    return make("tr", "", name, make("td", "", String(one.level)), make("td", "", classOf(one.kind)?.name ?? ""));
  }
  private asker(one: Person, { members }: Mine): HTMLTableRowElement {
    const yes = button("Nhận", "plain", () => this.run(this.recruit.accept(one.id), "Chưa nhận được người này."));
    yes.disabled = !this.recruit.leads || members.length >= MOST_MEMBERS;
    return make("tr", "", make("td", "", this.nameOf(one, () => this.person(one.id, one.name))), make("td", "", String(one.level)), make("td", "", classOf(one.kind)?.name ?? ""), make("td", "", yes));
  }
  private forChosen(what: "lead" | "kick"): void {
    const one = this.recruit.mine?.members.find(({ id }) => id === this.chosen);
    if (!one) return;
    const isLead = what === "lead";
    askBox(this.ui, isLead ? "Thăng nhóm trưởng" : "Khai trừ", isLead ? `Xác nhận để "${one.name}" thăng làm nhóm trưởng?` : `Xác nhận khai trừ "${one.name}" khỏi nhóm?`, "Đồng ý", () => this.run(isLead ? this.recruit.lead(one.id) : this.recruit.kick(one.id), "Chưa thực hiện được."));
  }
  private edit(what: "goal" | "time"): void {
    this.closeSide();
    const { recruit } = this;
    const ask = (words: string, news: Parameters<Recruit["change"]>[0]): void => askBox(this.ui, "Sửa lời mời", words, "Đồng ý", () => { this.closeSide(); this.run(recruit.change(news), "Chưa sửa được."); });
    const goals = goalPick([10, 71, 180, 25], [10, 101, 180, 106], () => undefined);
    const time = timePick(16, 106, 118, 52, new Date(recruit.mine!.time));
    const done = (): void => {
      if (what === "goal") {
        const goal = goals.goal();
        if (!goal) return this.tell("Chọn yêu cầu nhóm cụ thể!");
        if (goal.level > numberOf(this.session.self, "level")) return this.tell(`Cấp độ của bạn thấp hơn yêu cầu của nhóm (cấp ${goal.level})!`);
        return ask(`Xác nhận đổi yêu cầu nhóm thành: ${goal.name}?`, { goal: goal.id });
      }
      const [hour, minute] = time.values();
      const why = whyNotAt(Date.now(), hour, minute);
      if (why) return this.tell(why);
      ask(`Xác nhận đổi thời gian chờ thành ${hour} giờ ${minute} phút?`, { hour, minute });
    };
    this.side = originalWindow("Sửa lời mời", { width: 200, height: 250 }, () => this.closeSide(), line(what === "goal" ? "Yêu cầu nhóm" : "Thời gian hẹn trước", [20, 42, 160, 22], HEAD), ...(what === "goal" ? goals : time).parts,
      press("OK", [28, 215, 65, 24], "main", done), press("Hủy", [108, 215, 65, 24], "plain", () => this.closeSide()));
    this.side.classList.add("recruit");
    showWindow(this.ui, this.side);
  }
}
