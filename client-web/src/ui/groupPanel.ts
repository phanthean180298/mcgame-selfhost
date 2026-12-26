/** The group in the places of the original: who is in it, and who asks to join. */
import "./groupPanel.css";
import { classOf } from "../game/classes.ts";
import type { Asking, Party } from "../game/group.ts";
import { askBox } from "./ask.ts";
import { make } from "./dom.ts";
import { button } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow, table } from "./tables.ts";

/** Near enough to come back to the leader without a book, in dots of the map. */
const NEAR = 300;
export interface Around { pick(done: ((id: string) => void) | undefined): void; distanceTo(id: string): number }

export class GroupPanel {
  private box: HTMLElement | undefined;
  private page = 0;
  private chosen = "";
  private readonly list = make("div", "scroll list");
  private readonly presses = make("div", "presses");
  private readonly redraw = (): void => this.draw();
  constructor(private readonly party: Party, private readonly around: Around, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly search: () => void) {}

  toggle(): void {
    if (this.box) return this.close();
    this.page = this.party.asking.length > 0 && this.party.leads ? 1 : 0;
    const tabs = tabRow("Nhóm", [{ name: "Hiện tại" }, { name: "Xin vào" }, { name: "Mời nhóm", opens: () => this.search() }], (index) => { this.page = index; this.chosen = ""; this.draw(); });
    tabs.querySelectorAll<HTMLElement>("button")[this.page]?.click();
    this.box = originalWindow("Nhóm", { width: 310, height: 290 }, () => this.close(), at(tabs, 25, 40), make("div", "area", this.list), this.presses);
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
  private draw(): void {
    const { party, page } = this;
    const rows: readonly Asking[] = page === 0 ? party.members : party.asking;
    if (!rows.some(({ id }) => id === this.chosen)) this.chosen = "";
    const empty = page === 0 ? "Bạn chưa có nhóm. Bấm Mời vào nhóm rồi chọn một người trên bản đồ." : "Chưa có ai xin vào nhóm.";
    this.list.replaceChildren(rows.length === 0 ? make("p", "soft empty", empty) : table(["Tên", "Cấp", "Nghề"], rows.map((one) => this.lineOf(one))));
    this.presses.replaceChildren(...(page === 0 ? this.forMembers() : this.forAsking()));
  }
  private lineOf({ id, name, level, kind }: Asking): HTMLTableRowElement {
    const member = this.page === 0 ? this.party.members.find((one) => one.id === id) : undefined;
    const press = make("button", "leaf", name);
    press.type = "button";
    press.ariaPressed = String(id === this.chosen);
    const notes = [member && member === this.party.members[0] ? "Nhóm trưởng" : "", member?.away ? "Tạm rời" : ""].filter(Boolean);
    const line = make("tr", "", make("td", "", press, ...(notes.length > 0 ? [make("small", "soft", ` ${notes.join(", ")}`)] : [])), make("td", "", level > 0 ? String(level) : ""), make("td", "", classOf(kind)?.name ?? ""));
    if (id === this.chosen) line.ariaCurrent = "true";
    line.addEventListener("click", () => { this.chosen = id; this.draw(); });
    return line;
  }
  private forMembers(): readonly HTMLElement[] {
    const { party } = this;
    if (!party.inGroup) return [button("Mời vào nhóm", "main", () => this.invite())];
    const leave = button("Rời nhóm", "plain", () => party.leave());
    if (!party.leads) return [party.mine?.away ? button("Về nhóm", "main", () => this.comeBack()) : button("Tạm rời", "plain", () => party.stepAside()), leave];
    return [
      this.forChosen("Thăng trưởng", "Thăng làm nhóm trưởng", (id) => party.lead(id)), this.forChosen("Trục xuất", "Trục xuất khỏi nhóm", (id) => party.kick(id)),
      leave, button("Mời", "main", () => this.invite()),
    ];
  }
  private forAsking(): readonly HTMLElement[] {
    const { party } = this;
    const isEmpty = party.asking.length === 0;
    return [
      this.forChosen("Đồng ý", "Cho vào nhóm", (id) => party.accept(id)), this.forChosen("Từ chối", "Từ chối cho vào nhóm", (id) => party.reject(id)),
      Object.assign(button("Xóa danh sách", "plain", () => party.forgetAll()), { disabled: isEmpty }),
    ];
  }
  /** A button for the chosen player. It is grey while nobody else is chosen. */
  private forChosen(words: string, title: string, act: (id: string) => void): HTMLButtonElement {
    return Object.assign(button(words, "plain", () => act(this.chosen)), { title, disabled: !this.chosen || this.chosen === this.party.mine?.id });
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
    askBox(this.ui, "Về nhóm", "Cách nhóm trưởng quá xa, xác nhận sử dụng Sách Hồi Nhóm để lập tức về nhóm?", "Dùng sách", () => party.comeBack(false));
  }
}
