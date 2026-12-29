/** All guilds, eleven on a page, and the box to look for one by its number or its name. */
import { sought, type Guild, type Guilds, type SeekBy } from "../game/guild.ts";
import { askBox, choiceInput, showBox } from "./ask.ts";
import { make } from "./dom.ts";
import { press } from "./exact.ts";
import { Grid } from "./grid.ts";
import { at, pager } from "./original.ts";
import { popMenu } from "./popMenu.ts";

const ON_A_PAGE = 11;

export class GuildList {
  private page = 0;
  private words = "";
  private readonly table = new Grid("Danh sách bang hội", [23, 68, 434, 238], [["Số bang hội", 108.5], ["Tên bang", 108.5], ["Bang chủ", 108.5], ["Số người", 108.5]]);
  private readonly by = at(choiceInput("Tìm theo", [["id", "Số bang"], ["name", "Tên bang"]]), 260, 38, 65, 22);
  private readonly input = at(Object.assign(make("input"), { type: "text", ariaLabel: "Số bang hoặc tên bang" }), 327, 38, 100, 21.5);
  private readonly turner = pager((step) => { this.page += step; this.fill(); });
  constructor(private readonly guilds: Guilds, private readonly ui: HTMLElement, private readonly info: (leader: string) => void) {
    this.by.classList.add("guild-by");
    at(this.turner.view, 165, 309, 150, 23);
    this.input.addEventListener("keydown", (event) => { if (event.key !== "Enter") return; event.stopPropagation(); this.seek(); });
  }

  view(): readonly HTMLElement[] {
    this.fill();
    return [this.by, this.input, press("Tìm", [429, 37.5, 30, 23], "plain", () => this.seek()), this.table.element, this.turner.view];
  }
  private seek(): void {
    this.words = this.input.value.trim();
    this.page = 0;
    this.fill();
  }
  private fill(): void {
    const all = sought(this.guilds.all, this.by.value as SeekBy, this.words);
    const pages = Math.max(1, Math.ceil(all.length / ON_A_PAGE));
    this.page = Math.min(this.page, pages - 1);
    this.turner.show(this.page, pages);
    this.table.fill(all.slice(this.page * ON_A_PAGE, (this.page + 1) * ON_A_PAGE).map((one) => ({
      id: String(one.id), cells: [String(one.id), one.name, one.leader, String(one.people)],
      open: (x, y) => popMenu(this.ui, x, y, [["Xin gia nhập", () => this.ask(one)], ["Xem thông tin", () => this.info(one.master)]]),
    })));
  }
  private ask(one: Guild): void {
    const { guilds, ui } = this;
    if (guilds.mine) return showBox(ui, "Xin gia nhập", "Bạn đã vào bang hoặc đã gửi lời xin vào bang, mỗi người chỉ có thể vào 1 bang!");
    if (one.most > 0 && one.people >= one.most) return showBox(ui, "Xin gia nhập", "Thành viên bang này đã đầy!");
    askBox(ui, "Xin gia nhập", `Xác nhận gia nhập ${one.name}?`, () => guilds.join(one.id));
  }
}
