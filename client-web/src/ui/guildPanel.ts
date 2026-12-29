/** The guild in the places of the original: what it is, its people, the rights of each rank, who asks to join, and all guilds. */
import "./guildPanel.css";
import type { Guilds } from "../game/guild.ts";
import type { Session } from "../game/session.ts";
import { askBox, askWord, attempt, nameInput, showBox } from "./ask.ts";
import { make } from "./dom.ts";
import { line, lines, press, tabsAt, type Spot } from "./exact.ts";
import { GuildDonate } from "./guildDonate.ts";
import { GuildFound } from "./guildFound.ts";
import { GuildList } from "./guildList.ts";
import { GuildPeople } from "./guildPeople.ts";
import { guildRights } from "./guildRights.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import type { Meeting } from "./personLines.ts";
import { tabRow } from "./tables.ts";

const SIZE = { width: 480, height: 354 };
const LONGEST_NOTICE = 50;
const LOST = "thì tất cả kỹ năng liên quan đến bang hội sẽ được giữ nguyên, nhưng điểm cống hiến sẽ trở về 0, khi bạn gia nhập vào bang hội mới thì sẽ nhận lại 90% số điểm cống hiến trước.";
const ALSO = "Ngoài ra, nhiệm vụ bang hội của bạn cũng sẽ tự động bỏ.";
type Page = "about" | "people" | "rights" | "asking" | "all";
const NAMES: Readonly<Record<Page, readonly [name: string, width: number]>> = { about: ["T.tin", 42], people: ["T.viên", 42], rights: ["Q.hạn", 42], asking: ["Xin vào", 60], all: ["D.sách", 42] };

export class GuildPanel {
  private box: HTMLElement | undefined;
  private page: Page = "about";
  private readonly heads = make("div");
  private readonly body = make("div", "guild-page");
  private readonly people: GuildPeople;
  private readonly list: GuildList;
  private readonly found: GuildFound;
  private readonly donate: GuildDonate;
  private readonly redraw = (): void => this.draw();
  constructor(private readonly guilds: Guilds, private readonly session: Session, meeting: Meeting, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.people = new GuildPeople(guilds, meeting, ui);
    this.list = new GuildList(guilds, ui, meeting.info);
    this.found = new GuildFound(guilds, session, ui);
    this.donate = new GuildDonate(guilds, session, ui);
    session.listen("onShowDonatePanel", () => this.donate.open());
  }

  toggle(): void {
    if (this.box) return this.close();
    this.page = "about";
    this.box = originalWindow("Bang Hội", SIZE, () => this.close(), at(make("div", "area"), 15, 60, 450, 279), this.heads, this.body);
    this.box.classList.add("guild");
    this.guilds.changed.add(this.redraw);
    showWindow(this.ui, this.box);
    this.draw();
    this.load(this.guilds.load());
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.guilds.changed.delete(this.redraw);
    this.found.close();
  }
  private load(asked: Promise<void>): void { void attempt(this.session, this.tell, asked, "Chưa tải được bang hội, hãy thử lại sau."); }
  private open(page: Page): void {
    this.page = page;
    this.draw();
    if (page === "all") this.load(this.guilds.loadAll());
  }
  private draw(): void {
    const pages: readonly Page[] = ["about", "people", "rights", ...(this.guilds.me && this.guilds.may("canAdd") ? ["asking" as const] : []), "all"];
    if (!pages.includes(this.page)) this.page = "about";
    const row = tabRow("Bang hội", pages.map((page) => ({ name: NAMES[page][0] })), (index) => this.open(pages[index]!));
    [...row.children].forEach((tab, index) => { tab.ariaSelected = String(pages[index] === this.page); });
    this.heads.replaceChildren(tabsAt(row, 25, 40, pages.map((page) => NAMES[page][1])));
    this.body.replaceChildren(...this.pageOf(this.page));
  }
  private pageOf(page: Page): readonly HTMLElement[] {
    if (page === "all") return this.list.view();
    if (page === "about") return this.guilds.me ? this.about() : this.guilds.waits ? this.waiting() : this.alone();
    if (page === "rights") return guildRights(this.guilds, this.ui);
    return page === "people" ? this.people.members() : this.people.asking();
  }

  private facts(values: Readonly<Record<string, string | number>>): readonly HTMLElement[] {
    const spots: readonly (readonly [name: string, left: number, top: number])[] = [
      ["Tên bang", 48.5, 79], ["Bang chủ hiện tại", 48.5, 103], ["Tiền bang hội", 48.5, 129], ["Số ô kho", 48.5, 155], ["Chức vụ", 48.5, 181], ["Số bang hội", 48.5, 207],
      ["Cấp độ bang", 259, 79], ["Số người trong bang", 259, 104], ["Kinh nghiệm bang", 259, 129], ["Giới hạn thành viên", 259, 155], ["Điểm cống hiến", 259, 181], ["Điểm quyên góp", 259, 207],
    ];
    return spots.map(([name, left, top]) => line(`${name}:   ${values[name] ?? ""}`, [left, top, left < 200 ? 206 : 190, 20]));
  }
  private notice(words: string): HTMLElement { return at(make("p", "guild-notice scroll", words), 52, 233, 356, 59); }
  private about(): readonly HTMLElement[] {
    const { guilds } = this;
    const { mine, me } = guilds;
    if (!mine || !me) return [];
    const change = press("Đổi thông báo", [48.5, 295, 86, 23], "plain", () => this.askNotice());
    change.disabled = !guilds.may("canInfo");
    const place: Spot = [325, 295, 53, 23];
    return [
      ...this.facts({
        "Tên bang": mine.name, "Bang chủ hiện tại": mine.leader, "Tiền bang hội": mine.money, "Số ô kho": mine.pages, "Chức vụ": guilds.rankName(me.rank), "Số bang hội": mine.id,
        "Cấp độ bang": mine.level, "Số người trong bang": mine.people, "Kinh nghiệm bang": mine.exp, "Giới hạn thành viên": mine.most, "Điểm cống hiến": me.given, "Điểm quyên góp": me.donated,
      }),
      this.notice(`Thông báo: \n${mine.notice}`), change, press("Quyên góp", [203, 295, 53, 23], "plain", () => this.donate.open(), 11),
      guilds.leads ? press("Giải tán", place, "plain", () => this.askEnd("Giải tán", () => guilds.disband())) : press("Rời khỏi", place, "plain", () => this.askEnd("Rời khỏi", () => guilds.leave())),
    ];
  }
  private waiting(): readonly HTMLElement[] {
    const { guilds } = this;
    return [...this.facts({ "Tên bang": guilds.mine?.name ?? "" }), this.notice("Bạn đã gửi lời xin gia nhập bang, vui lòng chờ!"), press("Rời khỏi", [325, 295, 53, 23], "plain", () => guilds.leave())];
  }
  private alone(): readonly HTMLElement[] {
    return [
      press("Tạo bang", [48.5, 110, 92, 23], "plain", () => this.found.open()), line("Muốn tạo bang nhân vật phải có cấp độ 50 trở lên và tốn 1000000 bạc.", [155, 113, 300, 20]),
      press("Xin gia nhập", [48.5, 160, 92, 23], "plain", () => this.open("all")), line("Gia nhập bang hội để cùng vui với bạn bè.", [155, 163, 300, 20]),
      lines("Cùng chia ngọt sẻ bùi, đồng cam cộng khổ\nCùng nhau vượt thử thách, hóa giải gian nan\nHãy gia nhập bang hội, chung vui với bạn bè", [52, 210, 371, 80]),
    ];
  }
  private askEnd(name: "Giải tán" | "Rời khỏi", done: () => void): void {
    const [what, ending] = name === "Giải tán" ? ["giải tán", "giải tán bang hội không?"] : ["rời khỏi", "rời khỏi bang hội không?"];
    askBox(this.ui, name, [`Sau khi ${what} bang hội ${LOST} `, make("span", "warn", ALSO), ` Bạn có thật muốn ${ending}`], done);
  }
  private askNotice(): void {
    askWord(this.ui, "Đổi thông báo", "Điền thông báo bang hội: ", Object.assign(nameInput(LONGEST_NOTICE), { ariaLabel: "Thông báo" }), (words) => {
      if (words.trim()) this.guilds.notice(words.trim());
      else showBox(this.ui, "Đổi thông báo", "Hãy điền thông báo.");
    });
  }
}
