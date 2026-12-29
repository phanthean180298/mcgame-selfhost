/** "Tạo bang", the window of the original with the rules above the name of the new guild. */
import { FOUNDER_SILVER, nameProblem, NAME_LONGEST, type Guilds } from "../game/guild.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, nameInput, showBox } from "./ask.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const RULES = `Quy tắc bang

Điều kiện lập: Nhân vật cấp độ 50 trở lên và tốn 1000000 bạc.

Tên bang: Tên bang không vi phạm quy định về việc đặt tên của Vua Pháp Thuật, các tên vi phạm sẽ được BQT thay đổi hoặc thậm chí xóa bang. Nếu bạn không đặt được tên cho bang, có thể do tên đã có người đặt hoặc tên chứa ký tự đặc biệt. Vui lòng thử lại cho đến khi tên được chấp nhận.

Danh hiệu và quyền lợi trong bang:
    Bang chủ và các thành viên cao cấp trong bang có thể mời hoặc xóa thành viên trong bang 
    Bang chủ có quyền giải tán bang và cấp quyền cho các thành viên cao cấp
    Bang chủ có thể tự do đặt danh hiệu cho các thành viên trong bang

Chú ý: Bang chủ cần giải tán bang trước khi xóa nhân vật`;

export class GuildFound {
  private box: HTMLElement | undefined;
  constructor(private readonly guilds: Guilds, private readonly session: Session, private readonly ui: HTMLElement) {}

  open(): void {
    this.close();
    const input = at(nameInput(NAME_LONGEST), 113, 268, 199, 22);
    const send = (): void => this.found(input.value.trim());
    input.addEventListener("keydown", (event) => { if (event.key !== "Enter") return; event.stopPropagation(); send(); });
    this.box = originalWindow("Tạo bang", { width: 340, height: 338 }, () => this.close(), at(make("div", "area guild-rules", make("p", "scroll", RULES)), 15, 40, 310, 210),
      line("Tên bang: ", [36, 270, 75, 20]), input, press("OK", [95, 298, 60, 23], "plain", send), press("Hủy", [200, 298, 60, 23], "plain", () => this.close()));
    showWindow(this.ui, this.box);
    input.focus({ preventScroll: true });
  }
  close(): void { dropWindow(this.box); this.box = undefined; }
  private found(name: string): void {
    const { self } = this.session;
    const problem = nameProblem(name) ?? (Math.max(numberOf(self, "money"), numberOf(self, "moneyBind")) < FOUNDER_SILVER ? "Bạc không đủ, không thể tạo!" : undefined);
    if (problem) return showBox(this.ui, "Tạo bang", problem);
    askBox(this.ui, "Tạo bang", `Xác nhận tạo Bang Hội:${name}? Bạn sẽ phải tốn ${FOUNDER_SILVER} bạc!`, () => { this.guilds.found(name); this.close(); });
  }
}
