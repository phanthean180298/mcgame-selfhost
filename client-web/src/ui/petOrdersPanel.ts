/** "Thiết lập kỹ năng" in the places of the original (AIConfPanel): which skill a pet uses in each round when it stands for its owner, and on whom. */
import "./petOrdersPanel.css";
import { aimed, aimOf, BY_CHANCE, FIXED, FIXED_PLACES, GUARD, isFixed, MOST_ORDERS, NO_ORDERS, pressed, usableSkills, type Orders } from "../game/petOrders.ts";
import type { Pet } from "../game/pets.ts";
import { choiceInput, showRules } from "./ask.ts";
import { skillRow, type SkillRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { box as dot, line, press, type Spot } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { skillTip } from "./tips.ts";

const [ON_PAGE, STEP, IN_ROW, PLACE_STEP] = [6, 47, 6, 37];
/** What a skill aims at: its button, the short word beside the skill, and what the button explains. */
const AIMS = [
  ["Thi triển ngẫu nhiên", "Thi triển ngẫu nhiên", "Ngẫu nhiên chọn 1 kỹ năng pet trong nhóm để thi triển."],
  ["Pet có tấn công cao nhất", "Tấn công cao nhất", "Chọn 1 kỹ năng tấn công cao nhất của pet trong nhóm để thi triển"],
  ["Pet có sinh mệnh thấp nhất", "Sinh mệnh thấp nhất", "Chọn 1 kỹ năng sinh mệnh thấp nhất của pet trong nhóm để thi triển."],
  ["Pet có tốc độ nhanh nhất", "Tốc độ nhanh nhất", "Chọn 1 kỹ năng tốc độ nhanh nhất của pet trong nhóm để thi triển"],
] as const;
const [AT_PLACE, PLACE_WORD] = ["Tấn công vị trí cố định", "Vị trí cố định"];
const HELP = `Thiết lập AI Pet bao gồm thiết lập các lựa chọn kỹ năng pet, sắp xếp các kỹ năng sử dụng.
1. Lựa chọn kỹ năng: {#00FF00|Nhấp chọn kỹ năng, sau đó chọn các kỹ năng sẽ sử dụng trong trận đấu.}
Ngẫu nhiên: Chọn ngẫu nhiên 1 pet trong danh sách kỹ năng.
Tấn công cao nhất: Pet sẽ có sức tấn công ma pháp và vật lý cao nhất.
Sinh mệnh thấp nhất: Pet sẽ có điểm sinh mệnh thấp nhất.
Tốc độ nhanh nhất: Pet sẽ có tốc độ nhanh nhất.
Thi triển cố định: thiết lập vị trí đứng cho pet theo thứ tự {#00FF00|1,2,3,4,5 tương ứng với đối thủ}.
Nếu như kỹ năng cả 2 đội đều có thì sẽ ngẫu nhiên chọn 1 đội. Một khi mục tiêu đã chết, hệ thống sẽ tự chọn lấy.
2. Danh sách thi triển: {#00FF00|Nhấp chọn kỹ năng, sau đó chọn ô danh sách thi triển}, để sử dụng các kỹ năng phù hợp, có thể thiết lập nhiều nhất {#00FF00|24} thiết lập AI. Nếu thiết lập ít hơn số lượt, hệ thống sẽ chọn tuần hoàn.`;
const aimWord = (aim: number): string => (isFixed(aim) ? PLACE_WORD : AIMS[aim - 1]![1]);

export class PetOrdersPanel {
  private box: HTMLElement | undefined;
  private orders = NO_ORDERS;
  private keep: (orders: Orders) => void = () => undefined;
  private skills: readonly number[] = [];
  private rows: ReadonlyMap<number, SkillRow | undefined> = new Map();
  private chosen = 0;
  private page = 0;
  private readonly body = make("div");
  private readonly turner = pager((step) => { this.page += step; this.draw(); }, ["", ""]);
  constructor(private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  open(pet: Pet, orders: Orders, keep: (orders: Orders) => void): void {
    this.close();
    [this.orders, this.keep, this.page] = [orders, keep, 0];
    const area = (spot: Spot): HTMLElement => at(make("div", "well"), ...spot);
    const head = (words: string, spot: Spot): HTMLElement => line(words, spot, { align: "center" });
    const shown = originalWindow("Thiết lập kỹ năng", { width: 420, height: 400 }, () => this.close(), area([5, 40, 160, 350]), area([170, 39, 240, 140]), area([170, 185, 240, 205]),
      head("Danh sách kỹ năng", [5, 43, 160, 18]), head("Thiết lập mục tiêu", [170, 44, 240, 18]), head("Danh sách kỹ năng chiến đấu", [170, 190, 240, 18]), at(this.turner.view, 42, 355, 86), this.body);
    shown.classList.add("pet-orders");
    this.box = shown;
    this.read(pet).then(() => { if (this.box === shown) { this.draw(); showWindow(this.ui, shown); } }, (error: unknown) => { if (this.box === shown) this.close(); this.tell(wordsOf(error)); });
  }
  close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
  private async read(pet: Pet): Promise<void> {
    const known = [...new Set([...usableSkills(pet, () => 1), ...this.orders.rounds.filter((id) => id !== undefined)])];
    this.rows = new Map(await Promise.all(known.map(async (id) => [id, await skillRow(id)] as const)));
    this.skills = usableSkills(pet, (id) => this.rows.get(id)?.[2]);
    this.chosen = this.skills[0]!;
  }

  private picture(id: number, done: () => void): HTMLElement {
    const [name, icon] = this.rows.get(id) ?? [`Kỹ năng ${id}`, ""];
    return hint(slot({ name, picture: icon ? `/art/icons/${icon}` : "", quality: "common", count: 1 }, done), () => skillTip(id, true));
  }
  private row(id: number, index: number): HTMLElement {
    const choose = (): void => { this.chosen = id; this.draw(); };
    const picture = this.picture(id, choose);
    const name = line(this.rows.get(id)?.[0] ?? `Kỹ năng ${id}`, [45, 2, 103, 18]);
    const row = at(make("div", "outline order-skill", at(picture, 5, 6), name, at(make("span", "aim", `Mục tiêu:${aimWord(aimOf(this.orders, id))}`), 47, 19, 101, 24)), 10, 67 + index * STEP, 150, 45);
    row.ariaCurrent = String(id === this.chosen);
    row.addEventListener("click", (event) => { if (!picture.contains(event.target as Node)) choose(); });
    return row;
  }
  private aims(): readonly HTMLElement[] {
    const now = aimOf(this.orders, this.chosen);
    const take = (aim: number): void => { this.orders = aimed(this.orders, this.chosen, aim); this.draw(); };
    const place = isFixed(now) ? now - FIXED : 0;
    const free = AIMS.map(([words, , why], index) => hint(dot(words, [185, 69 + index * 20, 220, 20], now === index + BY_CHANCE, () => take(index + BY_CHANCE)), why));
    const fixed = hint(dot(AT_PLACE, [185, 149, 160, 20], isFixed(now), () => take(FIXED + place)), `Chọn 1 kỹ năng của pet vị trí số ${place + 1} trong nhóm để thi triển`);
    const seats = at(choiceInput("Vị trí của đối thủ", Array.from({ length: FIXED_PLACES }, (_, index) => [String(index), String(index + 1)] as const)), 350, 149, 50, 20);
    seats.value = String(place);
    seats.addEventListener("change", () => take(FIXED + Number(seats.value)));
    /** The guard needs nobody to aim at. */
    const isShut = this.chosen === GUARD;
    for (const one of [...free, fixed, seats]) (one as HTMLButtonElement | HTMLSelectElement).disabled = isShut;
    return [...free, fixed, seats];
  }
  private places(): readonly HTMLElement[] {
    return Array.from({ length: MOST_ORDERS }, (_, round) => {
      const id = this.orders.rounds[round];
      const change = (): void => { this.orders = pressed(this.orders, round, this.chosen); this.draw(); };
      const place = id === undefined ? slot(undefined, change) : this.picture(id, change);
      if (id === undefined) { place.append(make("span", "round", String(round + 1))); place.ariaLabel = `Lượt ${round + 1}`; }
      return at(place, 175 + (round % IN_ROW) * PLACE_STEP, 213 + Math.floor(round / IN_ROW) * PLACE_STEP);
    });
  }
  private draw(): void {
    const pages = Math.max(1, Math.ceil(this.skills.length / ON_PAGE));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.turner.show(this.page, pages);
    const first = this.page * ON_PAGE;
    const rows = Array.from({ length: ON_PAGE }, (_, index) => { const id = this.skills[first + index]; return id === undefined ? at(make("div", "outline order-skill", at(slot(undefined), 5, 6)), 10, 67 + index * STEP, 150, 45) : this.row(id, index); });
    this.body.replaceChildren(...rows, ...this.aims(), ...this.places(), at(make("p", "round-note", "Chỉ thị: con số hiển thị số lượt trận đấu"), 175, 361, 128, 26),
      press("Giúp đỡ", [306, 363, 48, 22], "plain", () => showRules(this.ui, HELP, "Giúp đỡ")), press("Lưu lại", [357, 363, 48, 22], "plain", () => { this.keep(this.orders); this.close(); }));
  }
}
