/** The people of a guild and those who ask to join, as tables. Two presses on a line tell what can be done. */
import { classOf } from "../game/classes.ts";
import { LEADER, type Guilds, type Member } from "../game/guild.ts";
import { askBox } from "./ask.ts";
import { line } from "./exact.ts";
import { Grid, type GridRow } from "./grid.ts";
import { strangerLines, type Meeting } from "./personLines.ts";
import { popMenu, type MenuLine } from "./popMenu.ts";

const HOW = "*Nhấp đôi chuột để thao tác";
const stateOf = ({ online }: Member): string => (online ? "Online" : "Offline");

export class GuildPeople {
  private readonly table = new Grid("Thành viên", [23, 68, 434, 238], [["Tên", 62], ["Chức", 62], ["Nghề", 62], ["Cấp", 62], ["Trạng thái", 62], ["Quyên góp", 62], ["Cống hiến", 62]]);
  private readonly guests = new Grid("Danh sách xin vào", [23, 68, 434, 238], [["Tên", 108.5], ["Nghề", 108.5], ["Cấp", 108.5], ["Trạng thái", 108.5]]);
  private readonly how = line(HOW, [35, 311, 408.5, 18], { align: "center" });
  constructor(private readonly guilds: Guilds, private readonly meeting: Meeting, private readonly ui: HTMLElement) {}

  members(): readonly HTMLElement[] {
    const { guilds } = this;
    this.table.fill(!guilds.me ? [] : guilds.members.map((one): GridRow => ({
      id: String(one.id), cells: [one.name, guilds.rankName(one.rank), classOf(one.job)?.name ?? "", String(one.level), stateOf(one), String(one.donated), String(one.given)],
      ...(one.id === guilds.me?.id ? {} : { open: (x: number, y: number) => this.openMember(one, x, y) }),
    })));
    return [this.table.element, this.how];
  }
  asking(): readonly HTMLElement[] {
    this.guests.fill(this.guilds.asking.map((one): GridRow => ({
      id: String(one.id), cells: [one.name, classOf(one.job)?.name ?? "", String(one.level), stateOf(one)], open: (x, y) => this.openGuest(one, x, y),
    })));
    return [this.guests.element, this.how];
  }
  private openMember(one: Member, x: number, y: number): void {
    const { guilds, ui } = this;
    const duties = guilds.may("canDuty") && one.rank !== LEADER ? guilds.ranks.filter(({ rank }) => rank !== LEADER && rank !== one.rank) : [];
    popMenu(ui, x, y, strangerLines(this.meeting, one.person, one.name),
      duties.map(({ rank, name }): MenuLine => [`Thăng làm ${name}`, () => askBox(ui, "Chức vụ", `Xác nhận cấp ${name} cho ${one.name}?`, () => guilds.giveRank(one.id, rank))]),
      guilds.may("canDel") && one.rank !== LEADER ? [["Trục xuất", () => askBox(ui, "Trục xuất", "Xác nhận trục xuất thành viên này?", () => guilds.kick(one.id))]] : [],
      guilds.leads ? [["Bang chủ", () => askBox(ui, "Bang chủ", `Xác nhận Bang chủ ${one.name}?`, () => guilds.handOver(one.person))]] : []);
  }
  private openGuest(one: Member, x: number, y: number): void {
    const { guilds, ui } = this;
    popMenu(ui, x, y, [...strangerLines(this.meeting, one.person, one.name),
      ["Cho gia nhập", () => askBox(ui, "Xin vào", `Xác nhận cho phép ${one.name} gia nhập?`, () => guilds.accept(one.id))], ["Từ chối", () => guilds.refuse(one.id)]]);
  }
}
