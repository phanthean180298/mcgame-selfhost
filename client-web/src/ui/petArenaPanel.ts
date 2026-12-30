/** "Đấu pet" and "Hoang Thú Tranh Hùng" in the places of the original (PetArenaPanel), with its two lists of ranks (PetArenaRankPanel, PetArenaPrevRankPanel). */
import "./petArenaPanel.css";
import { CHESTS, chestWords, groupAt, LEAST_LEVEL, MOST_FIGHTS, PET_ARENA, PetArena, placesAt, priceOfFight, priceOfWait, rowsIn, type ArenaKind, type Report, type Rival } from "../game/petArena.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { askBox, attempt, showRules } from "./ask.ts";
import { sample } from "./bench.ts";
import { teamNames } from "./data.ts";
import { make } from "./dom.ts";
import { box as tickBox, line, press, tabsAt } from "./exact.ts";
import { slot } from "./frame.ts";
import { Grid, type GridRow, type Head } from "./grid.ts";
import { hint } from "./hover.ts";
import { see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { strangerLines, type Meeting } from "./personLines.ts";
import type { PetTeamPanel } from "./petTeamPanel.ts";
import { popMenu } from "./popMenu.ts";
import { tabRow } from "./tables.ts";

const [MINUTE, SECOND] = [60, 1000];
const KEEP_NAME = "nl";
const GROUPS = ["Nhóm A", "Nhóm B", "Nhóm C", "Nhóm D", "Nhóm E (135-154)", "Nhóm F (155+)"];
const RIVALS: readonly Head[] = [["Hạng", 40], ["Tên đội", 104], ["Tên chủ nhân", 104], ["Tỷ lệ thắng", 50], ["Khiêu chiến", 66]];
const [TEAM, OWNER]: readonly Head[] = [["Tên đội", 100], ["Tên chủ nhân", 100]];
const RANKS: readonly Head[] = [["Hạng", 40], TEAM!, OWNER!, ["Cấp độ", 44]];
const STREAKS: readonly Head[] = [["Hạng", 40], TEAM!, OWNER!, ["Cấp độ", 37], ["Liên trảm", 37]];
const LAST_WEEK: readonly Head[] = [["Hạng", 48.3], ["Tên đội", 164.2], ["Tên chủ nhân", 193.2], ["Cấp độ", 48.3]];
const WATCH = "Sau khi khiêu chiến sẽ tự động xem chiến cuộc";
const FIRST = "Vui lòng đầu tiên hãy báo danh";
const GUIDE = `Hướng dẫn:
1. Đặt tên đội pet, không thể đổi cho đến mùa thi đấu liên server tiếp theo.
2. Pet xuất chiến phải {#FF0000|khóa}, có ít nhất {#C304EC|một con phẩm chất tím trở lên}, và không vượt quá cấp nhân vật 5 cấp.
3. Chọn pet từ danh sách đặt vào bảng xuất chiến, số lượng tối đa tùy cấp nhân vật (mỗi loại chỉ 1 con):
Nhóm,  Cấp,   Số lượng
A: 35–74      2
B: 75–94      3
C: 95–114     4
D: 115–134    5
E: 135+       5
4. Vị trí pet khi chiến đấu {#00FF00|từ trái sang phải tương ứng từ dưới lên}, đối thủ ngược lại. Mỗi thú có thể đặt AI riêng.
5. Thuộc tính không bao gồm tu luyện, kỹ năng, buff nhân vật, chỉ tính thuộc tính thú, khắc ấn, hộ vệ, trang bị.`;
const WILD_GUIDE = `{#FFD24A|Hoang Thú Tranh Hùng}: đấu trường dành riêng cho pet thường.
1. {#00FF00|Pet được tham gia}: chỉ pet bắt được trên bản đồ. {#FF0000|Không nhận} thần thú, thần thú tiến hóa và pet chỉ có trong shop hoặc túi quà (như Hổ Bì Dương, Tân Niên Kim Ngưu, Tân Niên Tiểu Ngưu). Danh sách pet chỉ hiện những con được vào.
2. {#00FF00|Báo danh}: nhân vật cấp 35 trở lên. Pet xuất chiến phải {#FF0000|khóa}, có ít nhất {#C304EC|một con phẩm chất tím trở lên}, không vượt quá cấp nhân vật 5 cấp, mỗi loại chỉ 1 con.
3. {#00FF00|Số pet theo nhóm cấp}:
Nhóm,  Cấp,   Số lượng
A: 35–74      2
B: 75–94      3
C: 95–114     4
D: 115–134    5
E: 135–154    5
F: 155+       5
4. {#00FF00|Khiêu chiến}: mỗi ngày 20 lần, có thể dùng vàng tăng lên tối đa 30 lần. Sau mỗi trận chờ 10 phút, có thể dùng vàng để bỏ chờ. Chỉ gặp đối thủ cùng nhóm cấp.
5. {#00FF00|Vị trí}: pet {#00FF00|từ trái sang phải tương ứng từ dưới lên}, đối thủ ngược lại. Mỗi pet có thể đặt kỹ năng riêng.
6. {#00FF00|Thuộc tính}: không tính tu luyện, kỹ năng và buff của nhân vật, chỉ tính thuộc tính pet, khắc ấn, hộ vệ và trang bị.
7. {#00FF00|Thưởng tuần}: từng trận không có điểm. Hạng được chốt lúc 0 giờ thứ Hai, 200 hạng đầu mỗi nhóm nhận {#FFD24A|điểm Hoang Thú}, hạng càng cao càng nhiều. Hãy bấm Nhận thưởng trong tuần, sang tuần sau phần chưa nhận sẽ mất.
8. {#00FF00|Đổi quà}: điểm Hoang Thú dùng trong Shop điểm thưởng của cửa sổ này, có Nội Đơn Huyền Thú, túi quà pet và túi Tứ Linh. Điểm, hạng và lượt đấu tách riêng với Đấu Pet.`;
/** A row of a list of ranks: rank, team, owner, level and what else the list tells. */
const rowsOf = (all: Value | undefined, change: (row: Record<string, unknown>, index: number) => Record<string, unknown> = (row) => row): readonly GridRow[] => rowsIn(all).map((row, index) => {
  const { rank, tName, name, level, last } = change(row, index);
  return { id: String(index), cells: [String(Number(rank) + 1), ...[tName, name, level, ...(last === undefined ? [] : [last])].map((words) => String(words ?? ""))] };
});
const two = (value: number): string => String(value).padStart(2, "0");

export class PetArenaPanel {
  private box: HTMLElement | undefined;
  private ranks: HTMLElement | undefined;
  private clock = 0;
  private readonly body = make("div");
  private readonly wait = line("", [145, 101, 52, 18]);
  private readonly rivals = new Grid("Đối thủ", [308, 127, 364, 285], RIVALS);
  private readonly redraw = (): void => this.draw();
  private readonly arena: PetArena;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly teams: PetTeamPanel, private readonly meeting: Meeting, private readonly tell: (words: string) => void, private readonly kind: ArenaKind = PET_ARENA) { this.arena = new PetArena(session, kind); }

  toggle(): void {
    if (this.box) return this.close();
    if (Number(this.session.self.level ?? 0) < LEAST_LEVEL) return this.tell(`Chỉ có người chơi cấp ${LEAST_LEVEL} trở lên mới tham gia ${this.kind.title}`);
    this.box = originalWindow(this.kind.title, { width: 700, height: 430 }, () => this.close(), at(make("div", "well"), 20, 39, 272, 228), at(make("div", "well"), 20, 268, 272, 150), at(make("div", "well"), 300, 39, 380, 381), this.body, this.wait);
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
  private guide(): string { return this.kind.calls ? WILD_GUIDE : GUIDE; }
  private do(work: Promise<unknown>): void { void attempt(this.session, this.tell, work, "Thao tác chưa thành công, hãy thử lại."); }
  private ask(words: string, done: () => Promise<void> | void): void { askBox(this.ui, this.kind.title, words, () => this.do(Promise.resolve(done()))); }
  private setTeam(): void {
    const { arena } = this;
    const open = (name?: string): void => this.teams.open({
      title: "Thiết lập nhóm pet thi đấu", guide: this.guide(), yes: arena.hasEntered ? "Sửa đổi thiết lập" : "Xác nhận báo danh", done: "", open: placesAt(Number(this.session.self.level ?? 0)), ...(name ? { name } : {}),
      load: () => arena.team(), ...(this.kind.calls ? { fits: (id: number) => arena.fits?.has(id) ?? false } : {}), save: (team) => arena.enter(name ?? KEEP_NAME, team),
    });
    if (arena.hasEntered) open(); else this.do(teamNames().then((all) => open(all[Math.floor(Math.random() * all.length)] ?? "")));
  }
  private fight(rival: Rival): void {
    const { own } = this.arena;
    if (own.today >= own.most) return this.tell("Đã vượt quá giới hạn số lần khiêu chiến. Nếu muốn tiếp tục khiêu chiến, hãy nhấp chọn Tăng số lần khiêu chiến");
    if (this.arena.waitLeft() > 0) return this.tell("Bạn chờ một lát hãy khiêu chiến tiếp, hoặc nhấn vào [Hủy thời gian chờ]");
    this.arena.fight(rival);
  }
  private buyFight(): void {
    const { hasEntered, own } = this.arena;
    if (!hasEntered) return this.arena.note(FIRST);
    if (own.most >= MOST_FIGHTS) return this.arena.note("Chỉ 10 cơ hội chiến đấu trong 1 ngày");
    this.ask(`Bạn xác định tốn ${priceOfFight(own.most)} vàng để có thêm 1 lần khiêu chiến không?`, () => this.arena.buyFight());
  }
  private endWait(): void {
    if (!this.arena.hasEntered) return this.arena.note(FIRST);
    const left = this.arena.waitLeft();
    if (left <= 0) return this.arena.note("Có thể trực tiếp khiêu chiến, hủy thời gian chờ");
    this.ask(`Bạn xác định tốn ${priceOfWait(left)} vàng để bỏ thời gian chờ không?`, () => this.arena.endWait());
  }
  private drawWait(): void { const left = this.arena.waitLeft(); this.wait.textContent = `${two(Math.floor(left / MINUTE))}:${two(left % MINUTE)}`; }
  private draw(): void {
    if (!this.box) return;
    this.drawWait();
    const { own, hasEntered, log, rivals } = this.arena;
    this.rivals.fill(rivals.map((rival) => {
      const go = (): HTMLElement => { const one = press("Khiêu chiến", [0, 0, 60, 20], "plain", () => this.fight(rival)); one.style.position = "static"; return one; };
      return { id: String(rival.id), cells: [String(rival.rank), rival.team, rival.owner, rival.rate, String(rival.id) === this.session.me ? "" : go()] };
    }));
    const say = make("div", "scroll arena-log", ...log.map((report) => this.report(report)));
    const watch = tickBox("Sau khi khiêu chiến…", [530, 55, 140, 22], this.arena.isShown, () => { this.arena.isShown = !this.arena.isShown; this.draw(); }, undefined, "#1deefb");
    watch.title = WATCH;
    this.body.replaceChildren(
      line(`Hạng h.tại của bạn:${hasEntered ? own.rank : "Chưa báo danh"}`, [30, 47, 173, 22], { size: 14, color: "#fa5b05" }), press("Xem bảng xếp hạng", [205, 46, 70, 23], "plain", () => void this.showRanks()),
      line("Số lần khiêu chiến:", [30, 76, 113, 18]), line(`${own.today}/${own.most}`, [145, 76, 52, 18]), press("Tăng thêm:", [205, 74, 70, 23], "plain", () => this.buyFight()),
      line("T.gian chờ k.chiến:", [30, 101, 113, 18]), press("Hủy chờ", [205, 99, 70, 23], "plain", () => this.endWait()),
      line("Thắng liên tục cao nhất tuần này:", [30, 127, 185, 18]), line(String(own.combo), [218, 127, 55, 18]),
      line("Xếp hạng tuần trước:", [30, 153, 113, 18]), line(own.lastRank < 0 ? "Tối đa là 200" : String(own.lastRank + 1), [145, 153, 58, 18]), press("Nhận thưởng", [205, 150, 70, 23], "plain", () => (hasEntered ? this.arena.takeAward() : this.arena.note(FIRST))),
      line("Điểm hiện tại:", [30, 177, 90, 18]), line(String(this.session.self[this.kind.points] ?? 0), [145, 177, 49, 18]), press("Shop điểm thưởng", [205, 175, 70, 23], "plain", () => this.do(this.session.ask("openShopDirect", this.kind.shop))),
      at(make("div", "arena-strip", "Xem phần thưởng xếp hạng"), 24, 201, 264, 20), at(make("div", "arena-strip"), 305, 91, 370, 20), ...CHESTS.map((chest, index) => this.chest(chest, index)), at(say, 26, 273, 260, 140),
      press(hasEntered ? "Sửa đổi thiết lập" : "Báo danh", [323, 54, 90, 26], "main", () => this.setTeam(), 14), press(this.kind.calls ? "Hướng dẫn" : "Giúp đỡ", [420, 54, 90, 26], "main", () => showRules(this.ui, this.guide(), this.kind.calls ? "Hướng dẫn" : "Giúp đỡ"), 14), watch, this.rivals.element);
    say.scrollTop = say.scrollHeight;
  }
  private report({ id, before, name, words }: Report): HTMLElement {
    if (!name) return make("p", "", words);
    const who = make("button", "", `[${name}]`);
    who.type = "button";
    who.addEventListener("click", ({ clientX, clientY }) => popMenu(this.ui, clientX, clientY, strangerLines(this.meeting, String(id), name)));
    return make("p", "", before, who, words);
  }
  private chest(chest: (typeof CHESTS)[number], index: number): HTMLElement {
    const place = at(make("div", "", slot(undefined)), 60 + index * 54, 226);
    see(sample(false, chest[0])).then(({ item }) => place.replaceChildren(hint(slot(item, () => undefined), chestWords(this.arena.own.group, chest, this.kind.coin)))).catch((error: unknown) => console.warn("A chest could not be shown.", error));
    return place;
  }
  private async showRanks(): Promise<void> {
    await attempt(this.session, this.tell, this.session.askFor(this.arena.call("onPetArenaRank"), this.arena.call("getPetArenaRank")).then(({ r, c }) => {
      const [ranks, streaks] = [new Grid("Xếp hạng Pet", [13, 48, 284, 234], RANKS), new Grid("Liên trảm", [318, 48, 314, 234], STREAKS)];
      ranks.fill(rowsOf(r));
      streaks.fill(rowsOf(c, (row, index) => ({ ...row, rank: index, last: row.combo ?? row.maxCombo ?? 0 })));
      this.openRanks("Xếp hạng Pet", { width: 650, height: 400 }, ranks.element, streaks.element,
        press("Xem Bảng xếp hạng tuần trước", [79, 339, 100, 23], "plain", () => void this.showLastWeek()), line("*Sau khi bảo trì, bảng xếp hạng sẽ được làm mới", [192, 340, 300, 20]));
    }), "Chưa tải được bảng xếp hạng.");
  }
  private async showLastWeek(): Promise<void> {
    await attempt(this.session, this.tell, this.session.askList(this.arena.call("getLastPetArenaRank")).then((all) => {
      const list = new Grid("Bảng xếp hạng tuần trước", [13, 73, 454, 234], LAST_WEEK);
      const tabs = tabRow("Nhóm", GROUPS.map((name) => ({ name })), (group) => list.fill(rowsOf(all[group])));
      this.openRanks("Bảng xếp hạng tuần trước", { width: 480, height: 360 }, at(make("div", "well"), 5, 65, 470, 250), list.element, tabsAt(tabs, 14, 46, [70, 70, 70, 70, 84, 84]));
      tabs.querySelectorAll("button")[groupAt(Number(this.session.self.level ?? 0))]?.click();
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
