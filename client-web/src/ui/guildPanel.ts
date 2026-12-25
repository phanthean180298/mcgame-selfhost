/** The guild in the places of the original: what it is, its people, all guilds, and the rights of each rank. */
import "./guildPanel.css";
import { classOf } from "../game/classes.ts";
import { FOUNDER_LEVEL, FOUNDER_SILVER, LEADER, nameProblem, NAME_LONGEST, RIGHTS, type Guilds, type Member, type Rank, type Right } from "../game/guild.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, choiceInput, nameInput } from "./ask.ts";
import { askWords, named } from "./askWords.ts";
import { make } from "./dom.ts";
import { button } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { isUpright, tabRow, table } from "./tables.ts";

const [ABOUT, MEMBERS, ALL, RANKS] = [0, 1, 2, 3];
const LONGEST_NOTICE = 200;
const LONGEST_RANK = 5;
const LOST = "thì tất cả kỹ năng liên quan đến bang hội sẽ được giữ nguyên, nhưng điểm cống hiến sẽ trở về 0. Khi gia nhập bang hội mới, bạn sẽ nhận lại 90% số điểm cống hiến trước. Nhiệm vụ bang hội của bạn cũng sẽ tự động bỏ.";
const vi = (value: number): string => value.toLocaleString("vi-VN");

export class GuildPanel {
  private box: HTMLElement | undefined;
  private tabs: HTMLElement | undefined;
  private page = ABOUT!;
  private chosen = 0;
  private readonly body = make("div", "area");
  private readonly presses = make("div", "presses");
  private readonly redraw = (): void => this.draw();
  constructor(private readonly guilds: Guilds, private readonly session: Session, private readonly pick: (done: (id: string) => void) => void, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    this.page = ABOUT!;
    this.chosen = 0;
    this.tabs = tabRow("Bang hội", [{ name: "T.tin" }, { name: "T.viên" }, { name: "D.sách" }, { name: "Q.hạn" }], (index) => { this.page = index; this.chosen = 0; this.draw(); if (index === ALL) this.load(this.guilds.loadAll()); });
    this.box = originalWindow("Bang Hội", isUpright() ? { width: 330, height: 470 } : { width: 480, height: 354 }, () => this.close(), at(this.tabs, isUpright() ? 15 : 25, 40), this.body, this.presses);
    this.box.classList.add("guild");
    this.box.classList.toggle("narrow", isUpright());
    this.guilds.changed.add(this.redraw);
    showWindow(this.ui, this.box);
    this.draw();
    this.load(this.guilds.load());
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.guilds.changed.delete(this.redraw);
  }
  private load(asked: Promise<void>): void { void attempt(this.session, this.tell, asked, "Chưa tải được bang hội, hãy thử lại sau."); }
  private turn(page: number): void { this.tabs?.querySelectorAll<HTMLElement>("button")[page]?.click(); }
  private draw(): void {
    const [body, presses] = this.page === MEMBERS ? this.members() : this.page === ALL ? this.all() : this.page === RANKS ? this.ranks() : this.about();
    this.body.replaceChildren(body);
    this.presses.replaceChildren(...presses);
  }
  private question(title: string, words: string, yes: string, done: () => void): () => void { return () => askBox(this.ui, title, words, yes, done); }

  private about(): readonly [HTMLElement, readonly HTMLElement[]] {
    const { guilds } = this;
    const { mine, me } = guilds;
    if (!mine || !me) return this.alone();
    const row = (name: string, value: string): HTMLElement => make("div", "", make("dt", "", name), make("dd", "", value));
    const facts = make("dl", "facts",
      row("Tên bang", mine.name), row("Cấp độ", String(mine.level)), row("Bang chủ", mine.leader), row("Thành viên", String(mine.people)),
      row("Tiền bang hội", vi(mine.money)), row("K.nghiệm", vi(mine.exp)), row("Số ô kho", String(mine.pages)), row("Giới hạn", String(mine.most)),
      row("Chức vụ", guilds.rankName(me.rank)), row("Cống hiến", vi(me.given)), row("Số bang hội", String(mine.id)), row("Quyên góp", vi(me.donated)));
    const notice = make("p", "well scroll notice", mine.notice || "Bang chưa có thông báo.");
    return [make("div", "", facts, notice), [
      button("Quyên góp", "main", () => this.donate()),
      ...(guilds.may("canInfo") ? [button("Đổi thông báo", "plain", () => this.askNotice(mine.notice))] : []),
      ...(guilds.leads
        ? [button("Đổi tên", "plain", () => this.askName("Đổi tên", (name) => guilds.rename(name))), button("Giải tán", "plain", this.question("Giải tán bang", `Sau khi giải tán bang hội ${LOST} Bạn có thật muốn giải tán bang hội không?`, "Giải tán", () => guilds.disband()))]
        : [button("Rời khỏi", "plain", this.question("Rời bang", `Sau khi rời khỏi bang hội ${LOST} Bạn có thật muốn rời bang hội không?`, "Rời khỏi", () => guilds.leave()))]),
    ]];
  }
  private alone(): readonly [HTMLElement, readonly HTMLElement[]] {
    const { guilds } = this;
    if (guilds.waits) return [make("p", "soft empty", `Bạn đã gửi lời xin gia nhập bang ${guilds.mine?.name ?? ""}, vui lòng chờ!`), [button("Hủy lời xin", "plain", () => guilds.leave())]];
    const line = (words: string, about: string, press: () => void): HTMLElement => make("div", "way", button(words, "main", press), make("p", "", about));
    return [make("div", "alone",
      line("Tạo bang", `Muốn tạo bang nhân vật phải có cấp độ ${FOUNDER_LEVEL} trở lên và tốn ${vi(FOUNDER_SILVER)} bạc.`, () => this.found()),
      line("Xin gia nhập", "Gia nhập bang hội để cùng vui với bạn bè.", () => this.turn(ALL!)),
      make("p", "well", "Cùng chia ngọt sẻ bùi, đồng cam cộng khổ. Cùng nhau vượt thử thách, hóa giải gian nan. Hãy gia nhập bang hội, chung vui với bạn bè.")), []];
  }
  private line(id: number, name: string, online: boolean, ...rest: readonly string[]): HTMLTableRowElement {
    const press = Object.assign(make("button", "leaf", name), { type: "button", ariaPressed: String(id === this.chosen) });
    const line = make("tr", online ? "" : "off", make("td", "", press), ...rest.map((words) => make("td", "", words)));
    if (id === this.chosen) line.ariaCurrent = "true";
    line.addEventListener("click", () => { this.chosen = id; this.draw(); });
    return line;
  }
  private list(names: readonly string[], lines: readonly HTMLTableRowElement[], empty: string): HTMLElement {
    return make("div", "scroll list", lines.length === 0 ? make("p", "soft empty", empty) : table(names, lines));
  }
  private need(on: boolean, press: HTMLButtonElement): HTMLButtonElement { return Object.assign(press, { disabled: !on }); }

  private members(): readonly [HTMLElement, readonly HTMLElement[]] {
    const { guilds } = this;
    if (!guilds.me) return [make("p", "soft empty", "Bạn chưa vào bang!"), []];
    const row = (one: Member, duty: string): HTMLTableRowElement => this.line(one.id, one.name, one.online, duty, classOf(one.job)?.name ?? "", String(one.level), one.online ? "Online" : "Offline");
    /** Two tables of the server number their rows on their own, so those who ask get numbers below zero here. */
    const asking = guilds.asking.map((one) => ({ ...one, id: -one.id }));
    const lines = [...asking.map((one) => row(one, "Chưa xác nhận")), ...guilds.members.map((one) => row(one, guilds.rankName(one.rank)))];
    const body = this.list(["Tên", "Chức", "Nghề", "Cấp", "Trạng thái"], lines, "");
    if (this.chosen < 0) {
      const id = -this.chosen;
      return [body, [this.need(guilds.may("canAdd"), button("Cho gia nhập", "main", () => guilds.accept(id))), this.need(guilds.may("canAdd"), button("Từ chối", "plain", () => guilds.refuse(id)))]];
    }
    const other = guilds.members.find(({ id, rank }) => id === this.chosen && rank !== LEADER && id !== guilds.me?.id);
    return [body, [
      ...(guilds.leads ? [
        this.need(other !== undefined, button("Đổi chức", "plain", () => other && this.askRank(other))),
        this.need(other !== undefined, button("Nhường bang chủ", "plain", () => other && askBox(this.ui, "Bang chủ", `Xác nhận thăng ${other.name} làm bang chủ? Bạn sẽ không còn là bang chủ nữa.`, "Xác nhận", () => guilds.handOver(other.person)))),
      ] : []),
      ...(guilds.may("canDel") ? [this.need(other !== undefined, button("Trục xuất", "plain", () => other && askBox(this.ui, "Trục xuất", `Xác nhận trục xuất ${other.name}?`, "Trục xuất", () => guilds.kick(other.id))))] : []),
      button("Mời", "main", () => { this.close(); this.tell("Chọn một người chơi trên bản đồ để mời vào bang."); this.pick((id) => guilds.invite(id)); }),
    ]];
  }
  private all(): readonly [HTMLElement, readonly HTMLElement[]] {
    const { guilds } = this;
    const lines = guilds.all.map(({ id, name, leader, level, people, most }) => this.line(id, name, true, leader, String(level), `${people}/${most}`));
    const one = guilds.all.find(({ id }) => id === this.chosen);
    const ask = (): void => {
      if (!one) return;
      if (guilds.mine) return this.tell("Bạn đã vào bang hoặc đã gửi lời xin vào bang, mỗi người chỉ có thể vào 1 bang!");
      if (one.people >= one.most) return this.tell("Thành viên bang này đã đầy!");
      askBox(this.ui, "Xin gia nhập", `Xác nhận gia nhập ${one.name}?`, "Xin vào", () => guilds.join(one.id));
    };
    return [this.list(["Tên bang", "Bang chủ", "Cấp", "Số người"], lines, "Chưa có bang hội nào."), [button("Làm mới", "plain", () => this.load(guilds.loadAll())), this.need(one !== undefined, button("Xin vào", "main", ask))]];
  }
  private ranks(): readonly [HTMLElement, readonly HTMLElement[]] {
    const { guilds } = this;
    if (!guilds.me) return [make("p", "soft empty", "Bạn chưa vào bang!"), []];
    const rows = guilds.ranks.map(({ rank, name, rights }) => {
      const input = Object.assign(nameInput(Math.max(LONGEST_RANK, name.length)), { value: name, disabled: !guilds.leads, ariaLabel: `Tên tự đặt của chức ${rank}` });
      const checks = RIGHTS.map(([right, , about]) => [right, Object.assign(make("input"), { type: "checkbox", checked: rights.has(right), disabled: !guilds.leads || rank === LEADER, title: about, ariaLabel: `${name}: ${about}` })] as const);
      const line = make("tr", "", make("td", "", input), ...checks.map(([, check]) => make("td", "", check)));
      const read = (): Rank => ({ rank, name: input.value.trim() || name, rights: new Set<Right>(checks.filter(([, check]) => check.checked).map(([right]) => right)) });
      return { line, read };
    });
    const heads = table(["Tên tự đặt", ...RIGHTS.map(([, name]) => name)], rows.map(({ line }) => line));
    heads.querySelectorAll("th").forEach((head, index) => { if (index > 0) head.title = RIGHTS[index - 1]![2]; });
    return [make("div", "scroll list rights", heads, make("p", "soft", guilds.leads ? "Thận trọng khi dùng các quyền quản lý như Thông báo, Trục xuất, Cấp quyền." : "Bạn không phải bang chủ, không thể thay đổi thiết lập quyền hạn.")),
      guilds.leads ? [button("Lưu quyền hạn", "main", this.question("Q.hạn", "Đổi cẩn thận. Xác nhận gửi?", "Gửi", () => guilds.saveRanks(rows.map(({ read }) => read()))))] : []];
  }
  private found(): void {
    const { self } = this.session;
    if (numberOf(self, "level") < FOUNDER_LEVEL) return this.tell(`Muốn tạo bang nhân vật phải có cấp độ ${FOUNDER_LEVEL} trở lên.`);
    if (Math.max(numberOf(self, "money"), numberOf(self, "moneyBind")) < FOUNDER_SILVER) return this.tell("Bạc không đủ, không thể tạo!");
    this.askName("Tạo bang", (name) => askBox(this.ui, "Tạo bang", `Xác nhận tạo Bang Hội: ${name}? Bạn sẽ phải tốn ${vi(FOUNDER_SILVER)} bạc!`, "Tạo", () => this.guilds.found(name)));
  }
  private askName(title: string, done: (name: string) => void): void {
    const input = nameInput(NAME_LONGEST);
    askWords(this.ui, title, "Tiếp", [named(`Tên bang (tối đa ${NAME_LONGEST} ký tự)`, input)], () => {
      const name = input.value.trim();
      const problem = nameProblem(name);
      if (!problem) queueMicrotask(() => done(name));
      return problem;
    });
  }
  private askNotice(now: string): void {
    const input = Object.assign(make("textarea"), { maxLength: LONGEST_NOTICE, rows: 4, value: now });
    askWords(this.ui, "Đổi thông báo", "Lưu", [named("Điền thông báo bang hội", input)], () => { this.guilds.notice(input.value.trim()); return undefined; });
  }
  private askRank(member: Member): void {
    const input = choiceInput("Chức vụ", this.guilds.ranks.filter(({ rank }) => rank !== LEADER).map(({ rank, name }) => [String(rank), name]));
    input.value = String(member.rank);
    askWords(this.ui, `Chức vụ của ${member.name}`, "Lưu", [named("Chức vụ", input)], () => { this.guilds.giveRank(member.id, Number(input.value)); return undefined; });
  }
  private donate(): void {
    const { self } = this.session;
    const field = (most: number): HTMLInputElement => Object.assign(make("input"), { type: "number", min: "0", max: String(most), step: "1", value: "0", inputMode: "numeric" });
    const [silver, gold] = [field(numberOf(self, "money")), field(numberOf(self, "gold"))];
    askWords(this.ui, "Quyên góp bang", "Quyên góp", [named(`Bạc (đang có ${vi(numberOf(self, "money"))})`, silver), named(`Vàng (đang có ${vi(numberOf(self, "gold"))})`, gold)], () => {
      const [s, g] = [Number(silver.value), Number(gold.value)];
      if (![s, g].every((one) => Number.isInteger(one) && one >= 0) || s + g === 0) return "Hãy điền số bạc hoặc số vàng muốn góp.";
      this.guilds.donate(s, g);
      return undefined;
    });
  }
}
