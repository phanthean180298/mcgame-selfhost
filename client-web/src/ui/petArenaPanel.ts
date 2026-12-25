/** "Đấu pet" in the places of the original (PetArenaPanel), with its two lists of ranks (PetArenaRankPanel, PetArenaPrevRankPanel). */
import "./petArenaPanel.css";
import { CHESTS, chestWords, LEAST_LEVEL, MOST_FIGHTS, PetArena, placesAt, priceOfFight, priceOfWait, rowsIn, type Rival } from "../game/petArena.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { askBox, attempt } from "./ask.ts";
import { sample } from "./bench.ts";
import { teamNames } from "./data.ts";
import { make } from "./dom.ts";
import { box as tickBox, line, press, tabsAt } from "./exact.ts";
import { button, slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow, tipOf } from "./original.ts";
import type { PetTeamPanel } from "./petTeamPanel.ts";
import { tabRow, table } from "./tables.ts";

const [MINUTE, SECOND, POINT_SHOP] = [60, 1000, 98];
const KEEP_NAME = "nl";
const GROUPS = ["Nhóm A", "Nhóm B", "Nhóm C", "Nhóm D", "Nhóm E (135-154)", "Nhóm F (155+)"];
const FIRST = "Vui lòng đầu tiên hãy báo danh.";
const GUIDE = `Hướng dẫn:
1. Đặt tên đội pet, không thể đổi cho đến mùa thi đấu tiếp theo.
2. Pet xuất chiến phải khóa, có ít nhất một con phẩm chất tím trở lên, và không vượt quá cấp nhân vật 5 cấp.
3. Chọn pet từ danh sách đặt vào bảng xuất chiến, số lượng tối đa tùy cấp nhân vật (mỗi loại chỉ 1 con):
Nhóm A (cấp 35–74): 2
Nhóm B (75–94): 3
Nhóm C (95–114): 4
Nhóm D (115–134): 5
Nhóm E (135 trở lên): 5
4. Vị trí pet khi chiến đấu từ trái sang phải.`;
const two = (value: number): string => String(value).padStart(2, "0");

export class PetArenaPanel {
  private box: HTMLElement | undefined;
  private ranks: HTMLElement | undefined;
  private clock = 0;
  private readonly body = make("div");
  private readonly wait = line("", [145, 101, 52, 18]);
  private readonly redraw = (): void => this.draw();
  private readonly arena: PetArena;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly teams: PetTeamPanel, private readonly tell: (words: string) => void) { this.arena = new PetArena(session); }

  toggle(): void {
    if (this.box) return this.close();
    if (Number(this.session.self.level ?? 0) < LEAST_LEVEL) return this.tell(`Nhân vật cấp ${LEAST_LEVEL} trở lên mới được tham gia.`);
    this.box = originalWindow("Đấu pet", { width: 700, height: 430 }, () => this.close(), at(make("div", "well"), 20, 39, 272, 228), at(make("div", "well"), 20, 268, 272, 150), at(make("div", "well"), 300, 39, 380, 381), this.body, this.wait);
    this.box.classList.add("arena");
    this.arena.changed.add(this.redraw);
    this.session.selfChanged.add(this.redraw);
    this.clock = window.setInterval(() => this.drawWait(), SECOND);
    this.draw();
    showWindow(this.ui, this.box);
    void attempt(this.session, this.tell, this.arena.load(), "Chưa tải được đấu trường pet.");
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    window.clearInterval(this.clock);
    this.arena.changed.delete(this.redraw);
    this.session.selfChanged.delete(this.redraw);
  }
  private do(work: Promise<unknown>): void { void attempt(this.session, this.tell, work, "Thao tác chưa thành công, hãy thử lại."); }
  private ask(words: string, done: () => Promise<void> | void): void { askBox(this.ui, "Đấu pet", words, "Xác nhận", () => this.do(Promise.resolve(done()))); }
  private setTeam(): void {
    const { arena } = this;
    const open = (name?: string): void => this.teams.open({
      title: "Thiết lập nhóm pet thi đấu", guide: GUIDE, yes: arena.hasEntered ? "Sửa đổi thiết lập" : "Xác nhận báo danh", done: "", open: placesAt(Number(this.session.self.level ?? 0)), ...(name ? { name } : {}),
      load: () => arena.team(), save: (team) => arena.enter(name ?? KEEP_NAME, team),
    });
    if (arena.hasEntered) open(); else this.do(teamNames().then((all) => open(all[Math.floor(Math.random() * all.length)] ?? "")));
  }
  private fight(rival: Rival): void {
    const { own } = this.arena;
    if (own.today >= own.most) return this.tell("Đã vượt quá giới hạn số lần khiêu chiến. Nếu muốn tiếp tục khiêu chiến, hãy nhấp chọn Tăng thêm.");
    if (this.arena.waitLeft() > 0) return this.tell("Bạn chờ một lát hãy khiêu chiến tiếp, hoặc nhấn Hủy chờ.");
    this.arena.fight(rival);
  }
  private buyFight(): void {
    const { hasEntered, own } = this.arena;
    if (!hasEntered) return this.tell(FIRST);
    if (own.most >= MOST_FIGHTS) return this.tell("Hôm nay không thể tăng thêm lượt khiêu chiến.");
    this.ask(`Bạn xác định tốn ${priceOfFight(own.most)} vàng để có thêm 1 lần khiêu chiến không?`, () => this.arena.buyFight());
  }
  private endWait(): void {
    if (!this.arena.hasEntered) return this.tell(FIRST);
    const left = this.arena.waitLeft();
    if (left <= 0) return this.tell("Có thể trực tiếp khiêu chiến, không cần hủy thời gian chờ.");
    this.ask(`Bạn xác định tốn ${priceOfWait(left)} vàng để bỏ thời gian chờ không?`, () => this.arena.endWait());
  }
  private drawWait(): void { const left = this.arena.waitLeft(); this.wait.textContent = `${two(Math.floor(left / MINUTE))}:${two(left % MINUTE)}`; }
  private draw(): void {
    if (!this.box) return;
    this.drawWait();
    const { own, hasEntered, log, rivals } = this.arena;
    const rows = rivals.map((rival) => {
      const isMe = String(rival.id) === this.session.me;
      const go = button("Khiêu chiến", "main", () => this.fight(rival));
      return make("tr", isMe ? "me" : "", ...[String(rival.rank), rival.team, rival.owner, rival.rate].map((words) => make("td", "", words)), make("td", "", ...(isMe ? [] : [go])));
    });
    const say = make("div", "scroll arena-log", ...log.map(({ name, words, isGuest }) => make("p", "", ...(isGuest ? [make("b", "", name), words] : ["Khiêu chiến ", make("b", "", name), words]))));
    const guide = button("Giúp đỡ", "main", () => tipOf(this.box!, make("p", "arena-guide", GUIDE), guide));
    const watch = tickBox("Sau khi khiêu chiến sẽ tự động xem chiến cuộc", [500, 54, 180, 20], false, () => undefined, 10);
    Object.assign(watch, { disabled: true, title: "Chưa xem lại được trận: máy chủ chỉ giữ kết quả." });
    this.body.replaceChildren(
      line(`Hạng h.tại của bạn: ${hasEntered ? own.rank : "Chưa báo danh"}`, [30, 47, 167, 22], { size: 14, color: "#fa5b05" }), press("Xem bảng xếp hạng", [205, 46, 70, 22], "plain", () => void this.showRanks()),
      line("Số lần khiêu chiến:", [30, 76, 113, 18]), line(`${own.today}/${own.most}`, [145, 76, 52, 18]), press("Tăng thêm", [205, 74, 70, 22], "plain", () => this.buyFight()),
      line("T.gian chờ k.chiến:", [30, 101, 113, 18]), press("Hủy chờ", [205, 99, 70, 22], "plain", () => this.endWait()),
      line("Thắng liên tục cao nhất tuần này:", [30, 127, 113, 18]), line(String(own.combo), [145, 127, 58, 18]),
      line("Xếp hạng tuần trước:", [30, 153, 113, 18]), line(own.lastRank < 0 ? "Tối đa là 200" : String(own.lastRank + 1), [145, 153, 58, 18]), press("Nhận thưởng", [205, 150, 70, 22], "plain", () => (hasEntered ? this.arena.takeAward() : this.tell(FIRST))),
      line("Điểm hiện tại:", [30, 177, 90, 18]), line(String(this.session.self.paPnt ?? 0), [145, 177, 49, 18]), press("Shop điểm thưởng", [205, 175, 70, 22], "plain", () => this.do(this.session.ask("openShopDirect", POINT_SHOP))),
      line("Xem phần thưởng xếp hạng", [24, 201, 264, 20], { align: "center" }), ...CHESTS.map((chest, index) => this.chest(chest, index)), at(say, 26, 273, 260, 140),
      press(hasEntered ? "Sửa đổi thiết lập" : "Báo danh", [323, 54, 90, 24], "main", () => this.setTeam(), 14), at(guide, 420, 54, 90, 24), watch,
      at(make("div", "scroll arena-list", table(["Hạng", "Tên đội", "Tên chủ nhân", "Tỷ lệ thắng", "Khiêu chiến"], rows)), 306, 119, 368, 294));
    say.scrollTop = say.scrollHeight;
  }
  private chest(chest: (typeof CHESTS)[number], index: number): HTMLElement {
    const place = at(make("div", "", slot(undefined)), 60 + index * 54, 226);
    see(sample(false, chest[0])).then(({ item }) => place.replaceChildren(hint(slot(item, () => undefined), chestWords(this.arena.own.group, chest)))).catch((error: unknown) => console.warn("A chest could not be shown.", error));
    return place;
  }
  private async showRanks(): Promise<void> {
    await attempt(this.session, this.tell, this.session.askFor("onPetArenaRank", "getPetArenaRank").then(({ r, c }) => {
      const rows = (all: Value | undefined, tell: (row: Record<string, Value>, index: number) => readonly unknown[]): readonly HTMLTableRowElement[] => rowsIn(all).map((row, index) => make("tr", "", ...tell(row as Record<string, Value>, index).map((words) => make("td", "", String(words ?? "")))));
      this.openRanks("Xếp hạng Pet", { width: 650, height: 400 }, at(make("div", "scroll arena-list", table(["Hạng", "Tên chủ nhân", "Thắng"], rows(r, ({ rank, name, win, total }) => [Number(rank) + 1, name, `${String(win)}/${String(total)}`]))), 5, 45, 300, 280),
        at(make("div", "scroll arena-list", table(["Hạng", "Tên chủ nhân", "Liên trảm"], rows(c, ({ name, maxCombo }, index) => [index + 1, name, maxCombo]))), 310, 45, 330, 280),
        press("Xem Bảng xếp hạng tuần trước", [79, 339, 110, 22], "plain", () => void this.showLastWeek()), line("*Sau khi bảo trì, bảng xếp hạng sẽ được làm mới", [195, 340, 300, 20]));
    }), "Chưa tải được bảng xếp hạng.");
  }
  private async showLastWeek(): Promise<void> {
    await attempt(this.session, this.tell, this.session.askList("getLastPetArenaRank").then((all) => {
      const list = at(make("div", "scroll arena-list"), 10, 70, 460, 240);
      const show = (group: number): void => list.replaceChildren(table(["Hạng", "Tên đội", "Tên chủ nhân", "Cấp độ"], rowsIn(all[group]).map(({ rank, tName, name, level }) => make("tr", "", ...[Number(rank) + 1, tName, name, level].map((words) => make("td", "", String(words ?? "")))))));
      show(0);
      this.openRanks("Bảng xếp hạng tuần trước", { width: 480, height: 360 }, at(make("div", "well"), 5, 65, 470, 250), list, tabsAt(tabRow("Nhóm", GROUPS.map((name) => ({ name })), show), 14, 46, [70, 70, 70, 70, 84, 84]));
    }), "Chưa tải được bảng xếp hạng.");
  }
  private openRanks(title: string, size: { readonly width: number; readonly height: number }, ...inside: readonly HTMLElement[]): void {
    dropWindow(this.ranks);
    const ranks = originalWindow(title, size, () => { dropWindow(ranks); if (this.ranks === ranks) this.ranks = undefined; }, ...inside);
    ranks.classList.add("arena");
    this.ranks = ranks;
    showWindow(this.ui, ranks);
  }
}
