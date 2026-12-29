/** "Nhóm" in the places of the original (GroupPanel): who is in the group, and who asks to join. */
import "./groupPanel.css";
import { classOf } from "../game/classes.ts";
import type { Asking, Party } from "../game/group.ts";
import { askBox } from "./ask.ts";
import { make } from "./dom.ts";
import { press, tabsAt } from "./exact.ts";
import { Grid } from "./grid.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

/** Near enough to come back to the leader without a book, in dots of the map. */
const NEAR = 300;
const SEARCH_LEVEL = 30;
export interface Around { pick(done: ((id: string) => void) | undefined): void; distanceTo(id: string): number }

export class GroupPanel {
  private box: HTMLElement | undefined;
  private page = 0;
  private readonly grid = new Grid("Nhóm", [23, 68, 264, 164], [["Tên", 88], ["Cấp", 88], ["Nghề", 88]]);
  private readonly presses = make("div", "group-presses");
  private readonly redraw = (): void => this.draw();
  constructor(private readonly party: Party, private readonly around: Around, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly search: () => void, private readonly level: () => number) {}

  toggle(): void {
    if (this.box) return this.close();
    this.page = this.party.asking.length > 0 && this.party.leads ? 1 : 0;
    const heads = tabRow("Nhóm", [{ name: "Nhóm hiện tại" }, { name: "Danh sách xin vào" }], (index) => { this.page = index; this.draw(); });
    heads.querySelectorAll<HTMLElement>("button")[this.page]?.click();
    this.box = originalWindow("Nhóm", { width: 310, height: 290 }, () => this.close(), at(make("div", "area"), 15, 60, 280, 180), tabsAt(heads, 25, 40, [60, 60]),
      press("Mời nhóm", [235, 35, 60, 23], "plain", () => this.toSearch()), this.grid.element, this.presses);
    this.box.classList.add("group");
    this.party.changed.add(this.redraw);
    showWindow(this.ui, this.box);
    this.draw();
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.party.changed.delete(this.redraw);
  }
  private toSearch(): void {
    if (this.level() < SEARCH_LEVEL) return this.tell("Người chơi cấp 30 trở lên mới được mời nhóm！");
    this.search();
  }
  private draw(): void {
    const { party, page } = this;
    const rows: readonly Asking[] = page === 0 ? party.members : party.asking;
    this.grid.fill(rows.map(({ id, name, level, kind }) => ({ id, cells: [name, level > 0 ? String(level) : "", classOf(kind)?.name ?? ""] })));
    this.presses.replaceChildren(...(page === 0 ? this.forMembers() : this.forAsking()));
  }
  private button(name: string, left: number, act: () => void, width = 60): HTMLButtonElement { return press(name, [left, 252, width, 23], "plain", act, 11); }
  private forMembers(): readonly HTMLElement[] {
    const { party } = this;
    if (!party.inGroup) return [];
    const leave = this.button("Rời nhóm", 155, () => party.leave());
    if (!party.leads) return [party.mine?.away ? this.button("Về nhóm", 90, () => this.comeBack(), 51) : this.button("Tạm rời", 90, () => party.stepAside(), 51), leave];
    return [
      this.button("Thăng làm nhóm trưởng", 25, () => this.forOther("Đừng tỏ ra mình là nhóm trưởng", (id) => party.lead(id))),
      this.button("Trục xuất khỏi nhóm", 90, () => this.forOther("Nếu muốn rời nhóm có thể chủ động rời", (id) => party.kick(id))),
      leave, this.button("Mời vào nhóm", 220, () => this.invite()),
    ];
  }
  private forAsking(): readonly HTMLElement[] {
    const { party } = this;
    if (party.inGroup && !party.leads) return [];
    const withChosen = (act: (id: string) => void) => (): void => { if (this.grid.chosen) act(this.grid.chosen); };
    return [this.button("Nhận lời mời", 25, withChosen((id) => party.accept(id))), this.button("Từ chối lời mời", 90, withChosen((id) => party.reject(id))), this.button("Xóa danh sách", 155, () => party.forgetAll())];
  }
  private forOther(own: string, act: (id: string) => void): void {
    const { chosen } = this.grid;
    if (!chosen) return;
    if (chosen === this.party.mine?.id) return this.tell(own);
    act(chosen);
  }
  /** The window makes room, so that the people on the map can be tapped. */
  private invite(): void {
    this.close();
    this.tell("Chọn một người chơi trên bản đồ để mời vào nhóm.");
    this.around.pick((id) => this.party.invite(id));
  }
  private comeBack(): void {
    const { party } = this;
    if (this.around.distanceTo(party.members[0]!.id) < NEAR) return party.comeBack(true);
    askBox(this.ui, "Về nhóm", "Cách nhóm trưởng quá xa, xác nhận sử dụng Sách Hồi Nhóm để lập tức về nhóm?", () => party.comeBack(false));
  }
}
