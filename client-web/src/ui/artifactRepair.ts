/** "Sửa" on the page of the divine weapons: a press hangs the hammer on the mouse for one weapon, with Ctrl all of them are repaired at once. */
import { lying, type Owned } from "../game/items.ts";
import { ARTIFACT_PLACES, PER_STONE, stonesFor, worn } from "../game/repair.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { armTool, letGo } from "./carry.ts";
import { press, type Spot } from "./exact.ts";
import { hint } from "./hover.ts";
import hammer from "./original/handrepair.webp";

const TIP = "Sửa chữa：Nhấp nút Sửa để tiến hành hồi phục độ bền cho thần khí trang bị，mỗi lần sửa sẽ tốn 1 viên Thâm Lam Tinh（CTRL + nhấp chuột để có thể sửa chữa toàn bộ thần khí của trang bị，số lượng Thâm Lam Tinh tiêu tốn phụ thuộc vào tổng độ bền hồi phục cho thần khí，1 viên Thâm Lam Tinh = 500 độ bền）";
const lacking = (count: number): string => `Không đủ Thâm Lam Tinh, cần ${count} Thâm Lam Tinh`;

export class ArtifactRepair {
  private isArmed = false;

  constructor(private readonly session: Session, private readonly tell: (words: string) => void) {}

  button(place: Spot): HTMLElement {
    const element = press("Sửa", place, "plain", () => undefined);
    element.addEventListener("click", ({ ctrlKey, metaKey }) => { if (ctrlKey || metaKey) this.all(); else this.arm(); });
    return hint(element, TIP);
  }
  /** True when the press was meant for the hammer. */
  takes(thing: Owned): boolean {
    if (!this.isArmed) return false;
    letGo();
    if (worn(thing) === 0) { this.tell("Độ bền thân khí chưa giảm, không thể sửa chữa!"); return true; }
    const stones = stonesFor(this.session.things, 1);
    if (stones) void attempt(this.session, this.tell, this.session.ask("magicWeaponAutoRepair", thing.id, stones[0]!), "Chưa sửa được. Hãy thử lại.");
    else this.tell(lacking(1));
    return true;
  }
  private arm(): void {
    armTool(hammer, () => { this.isArmed = false; });
    this.isArmed = true;
  }
  private all(): void {
    const { things } = this.session;
    const weapons = [...lying(things, ARTIFACT_PLACES).values()];
    const count = Math.ceil(weapons.reduce((sum, one) => sum + worn(one), 0) / PER_STONE);
    if (count === 0) return this.tell("Độ bền thân khí chưa giảm, không thể sửa chữa!");
    const stones = stonesFor(things, count);
    if (!stones) return this.tell(lacking(count));
    void attempt(this.session, this.tell, this.session.ask("magicWeaponAllRepair", weapons.map(({ id }) => id), stones), "Chưa sửa được. Hãy thử lại.");
  }
}
