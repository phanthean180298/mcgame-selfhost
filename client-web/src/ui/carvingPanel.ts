/** "Không Gian Điêu Khắc" in the places of the original (PetPVESystem): the tower with its ranks, and the carvings of eight parts. */
import "./carvingPanel.css";
import { Carvings, CARVINGS, floorsAt, isOpen, OPENS, PARTS, PER_MASTER, priceOfTry, STEPS, stepsIn, sumOf, TOP_FLOOR, TOP_MASTER, type CarvingData, type Tower } from "../game/carving.ts";
import { CLASSES } from "../game/hero.ts";
import { PLACES } from "../game/petArena.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { carvingData, number } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, tabsAt, type Spot } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { panel, slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { PetTeamPanel } from "./petTeamPanel.ts";
import { table, tabRow } from "./tables.ts";

const NAME = "Không Gian Điêu Khắc";
const [CYAN, YELLOW] = ["#00ffff", "#ffff00"];
const GUIDE = "Hướng dẫn:\n1.Pet xuất chiến phải đã khóa và không được vượt nhân vật 5 cấp\n2.Chọn pet vào khung, tối đa 5 pet (không trùng loại)\n3.Mỗi pet có AI riêng, không cài thì thao tác ngẫu nhiên";
const FLOOR_TOPS = [221, 151, 85] as const;
const CARVING_SPOTS = [[436, 71], [488, 145], [436, 226], [327, 226], [276, 145], [327, 71]] as const;
/** Stats of all carvings, then of the master, in the order and places of the original. */
const SUMS = [[1, 219, 318], [4, 327, 318], [5, 429, 318], [6, 535, 318], [7, 219, 339], [8, 327, 339], [9, 429, 339], [11, 535, 339], [13, 219, 360], [31, 309, 360], [32, 414, 360], [58, 535, 360]] as const;
const MASTER_SPOTS = [[219, 398], [346, 398], [498, 398], [219, 420], [411, 420]] as const;
const LONGEST_WAIT = 15_000;

export class CarvingPanel {
  private box: HTMLElement | undefined;
  private data: CarvingData | undefined;
  private tab = 0;
  private part = 0;
  private carving = 0;
  private waiting: ReturnType<typeof setTimeout> | undefined;
  private readonly work: Carvings;
  private readonly teams: PetTeamPanel;
  private readonly body = make("div");

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.work = new Carvings(session);
    this.teams = new PetTeamPanel(session, ui, tell);
    this.work.changed = () => { clearTimeout(this.waiting); this.waiting = undefined; if (this.box) this.draw(); };
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, carvingData().then((data) => { this.data = data; if (!this.box) this.open(); }), `Chưa mở được ${NAME}.`);
  }
  private open(): void {
    this.tab = 0;
    const tabs = tabsAt(tabRow(NAME, [{ name: "Khiêu Chiến" }, { name: "Thăng Cấp" }], (index) => { this.tab = index; this.draw(); }), 13, 41, [90, 90]);
    this.box = originalWindow(NAME, { width: 680, height: 460 }, () => this.close(), tabs, this.body);
    this.draw();
    showWindow(this.ui, this.box);
    this.work.read();
  }
  private close(): void { clearTimeout(this.waiting); this.waiting = undefined; dropWindow(this.box); this.box = undefined; }
  private draw(): void {
    const { now } = this.work;
    this.body.replaceChildren(...(now ? (this.tab === 0 ? this.tower(this.data!, now) : this.carvings(this.data!, now)) : [line("Đang tải...", [10, 200, 660, 24], { align: "center" })]));
  }
  private rules(words: string): void { const box = panel("Quy tắc", () => box.remove(), make("p", "crystal-rules", words)); this.ui.append(box); }
  private setTeam(): void {
    this.teams.open({ title: "Thiết lập pet", guide: GUIDE, yes: "Lưu thiết lập", done: "Cài đặt thành công", open: PLACES, load: async () => this.work.now?.team ?? new Map(), save: (team) => this.work.save(team) });
  }
  private tower(data: CarvingData, now: Tower): readonly HTMLElement[] {
    const rows = this.work.climbers.map(({ name, level, kind, floor }, index) => make("tr", "", ...[String(index + 1), name, String(level), CLASSES[kind] ?? "", String(floor)].map((words) => make("td", "", words))));
    const next = now.floor + 1;
    const [item, papers] = data.prizes[Math.min(next, TOP_FLOOR) - 1]!;
    const prize = at(make("div", "", slot(undefined)), 303, 321);
    see(sampleOf({ equipment: false, template: item, count: 1, bound: true })).then((seen) => prize.replaceChildren(hint(slot(seen.item), () => explain(seen))), (error: unknown) => console.warn("A prize could not be shown.", error));
    const log = at(make("p", "tower-log scroll", this.work.log.join("\n")), 506, 78, 149, 268);
    queueMicrotask(() => { log.scrollTop = log.scrollHeight; });
    const fight = press(this.waiting ? "Đang khiêu chiến" : "Khiêu chiến", [384, 415, 276, 25], "main", () => this.fight(now));
    fight.disabled = this.waiting !== undefined || now.floor >= TOP_FLOOR;
    return [at(make("div", "well"), 20, 73, 198, 290), at(make("div", "climbers scroll", table(["No", "Char", "Lv", "Nghề", "Tầng"], rows)), 24, 78, 190, 254),
      line(`XH: ${this.work.rank >= 0 ? this.work.rank + 1 : "Chưa có"}`, [25, 337, 188, 20], { align: "center", color: YELLOW }),
      at(make("div", "well"), 222, 73, 275, 217), at(make("div", "well"), 501, 73, 159, 278), log,
      ...floorsAt(now.floor).map((floor, index) => at(make("div", floor === next ? "floor next" : "floor", make("span", "", `Tầng ${floor}`), floor <= now.floor ? make("b", "", "Đã vượt") : ""), 232, FLOOR_TOPS[index]!, 255, 58)),
      line(`Thưởng tầng ${Math.min(next, TOP_FLOOR)}`, [284, 294, 188, 18], { align: "center", color: YELLOW }), at(make("div", "well"), 284, 313, 188, 52), prize,
      line("Văn Chỉ:", [345, 329, 56, 20]), line(number.format(papers), [402, 329, 66, 20], { color: YELLOW }),
      line(`Lượt đổi miễn phí: ${now.exchanges}`, [43, 392, 128, 20], { color: CYAN }), line(`Lượt đổi cao cấp: ${now.goldExchanges}`, [174, 392, 128, 20], { color: CYAN }),
      line(`Lượt chiến mua: ${now.bought}`, [384, 369, 128, 20], { color: CYAN }), line(`Chiến miễn phí: ${now.free}`, [384, 392, 130, 20], { color: CYAN }),
      press("Cài Đặt", [560, 358, 100, 25], "plain", () => this.setTeam()),
      press("Lượt mua", [596, 389, 64, 22], "plain", () => askBox(this.ui, NAME, `Xác nhận dùng ${priceOfTry(now)} vàng để mua thêm lượt chiến?`, "Mua", () => this.work.buyTry())),
      press("Đổi", [43, 415, 100, 25], "main", () => askBox(this.ui, NAME, "Phần thưởng đổi miễn phí phụ thuộc vào số tầng vượt được, số tầng càng cao phần thưởng nhận càng nhiều", "Đổi", () => this.work.exchange())),
      press("Đổi cao cấp", [174, 415, 100, 25], "main", () => askBox(this.ui, NAME, "Xác nhận dùng 25 vàng để đổi lấy 50 Văn Chỉ?", "Đổi", () => this.work.exchangeForGold())),
      press("Quy tắc", [303, 416, 72, 22], "plain", () => this.rules(data.towerRules)), fight];
  }
  private fight(now: Tower): void {
    if (now.team.size === 0) return this.tell("Hãy cài đặt pet thi đấu trước khi khiêu chiến tầng tiếp theo");
    /** A refusal comes only as a note, so the button opens again by itself. */
    this.waiting = setTimeout(() => { this.waiting = undefined; if (this.box) this.draw(); }, LONGEST_WAIT);
    this.work.fight();
    this.draw();
  }
  private carvings(data: CarvingData, now: Tower): readonly HTMLElement[] {
    const stat = (id: number, amount: number): string => `${data.names[id]}: ${number.format(amount)}`;
    const chosen = isOpen(now, this.carving) ? this.carving : 0;
    const [step, { stat: kind, amounts, costs }] = [now.steps[this.part]![chosen]!, data.parts[this.part]![chosen]!];
    const sums = sumOf(data, now);
    const centre = (words: string, top: number, color?: string): HTMLElement => line(words, [340, top, 152, 18], { align: "center", ...(color ? { color } : {}) });
    const parts = Array.from({ length: PARTS }, (_, part) => {
      const button = Object.assign(make("button", "carve-part", `Ô ${part + 1}\nLv ${now.steps[part]!.reduce((sum, one) => sum + one, 0)}`), { type: "button", ariaPressed: String(part === this.part) });
      button.addEventListener("click", () => { this.part = part; this.draw(); });
      return at(button, part < PARTS / 2 ? 28 : 114, 83 + (part % (PARTS / 2)) * 86, 78, 78);
    });
    const carve = press("Thăng cấp", [386, 247, 60, 22], "main", () => askBox(this.ui, NAME, "Xác nhận thăng cấp Khắc Văn này?", "Thăng cấp", () => this.work.carve(this.part, chosen)));
    carve.disabled = step >= STEPS;
    const master = data.masters[now.master - 1] ?? [];
    return [at(make("div", "well"), 20, 73, 181, 367), at(make("div", "well"), 209, 73, 451, 217), at(make("div", "well"), 209, 296, 451, 146), ...parts,
      ...Array.from({ length: CARVINGS }, (_, at) => this.icon(data, now, at, chosen)).flat(),
      centre("Hiện tại", 136, YELLOW), centre(step > 0 ? stat(kind, amounts[step - 1]!) : "Không", 153), centre("Cấp sau", 171, YELLOW), centre(step < STEPS ? stat(kind, amounts[step]!) : "MAX", 188),
      centre("Tiêu hao Văn Chỉ", 206, YELLOW), centre(step < STEPS ? number.format(costs[step]!) : "Không", 224), carve,
      hint(at(make("div", "carve-part", `Bậc ${now.master}`), 214, 80, 58, 58), () => make("p", "crystal-rules", this.masterWords(data, now))),
      press("Quy tắc", [584, 77, 68, 22], "plain", () => this.rules(data.carvingRules)), line(`Văn Chỉ còn lại: ${number.format(now.papers)}`, [512, 102, 140, 20], { align: "right", color: YELLOW }),
      line("Th.tính Khắc Văn", [219, 299, 431, 18], { align: "center", color: YELLOW }), ...SUMS.flatMap(([id, left, top]) => (sums.has(id) ? [line(stat(id, sums.get(id)!), [left, top, 104, 18] satisfies Spot)] : [])),
      line("Th.tính Bậc Thầy Điêu Khắc", [219, 379, 431, 18], { align: "center", color: YELLOW }), ...master.map(([id, amount], index) => line(stat(id, amount), [...MASTER_SPOTS[index]!, 125, 18]))];
  }
  private icon(data: CarvingData, now: Tower, index: number, chosen: number): readonly HTMLElement[] {
    const [[left, top], { stat }, step, open] = [CARVING_SPOTS[index]!, data.parts[this.part]![index]!, now.steps[this.part]![index]!, isOpen(now, index)];
    const button = Object.assign(make("button", "carving", ...(open ? [Object.assign(make("img"), { src: `/art/icons/${data.icons[stat]!}`, alt: "" })] : [])), { type: "button", ariaPressed: String(open && index === chosen), ariaLabel: `${data.names[stat]!} cấp ${step}`, disabled: !open });
    button.addEventListener("click", () => { this.carving = index; this.draw(); });
    const words = open ? `${data.names[stat]!} ${step > 0 ? `Lv.${step}` : "Khóa"}` : `Mở tầng ${OPENS[index]!}`;
    return [at(button, left + 13, top, 44, 44), line(words, [left - 20, top + 45, 110, 18], { align: "center", size: 11 })];
  }
  private masterWords({ masters, names }: CarvingData, now: Tower): string {
    if (now.master >= TOP_MASTER) return "Đã MAX";
    const need = (now.master + 1) * PER_MASTER;
    return [`Khi tổng lv của tất cả Khắc Văn đạt lv ${need} sẽ thăng bậc`, `Hiện ${stepsIn(now)}/${need}`, "Tầng sau:", ...masters[now.master]!.map(([id, amount]) => `${names[id]} tổng tăng : ${number.format(amount)}`)].join("\n");
  }
}
