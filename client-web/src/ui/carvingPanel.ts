/** "Không Gian Điêu Khắc" in the places of the original (PetPVESystem): the tower with its ranks, and the carvings of eight parts. */
import "./carvingPanel.css";
import { Carvings, CARVINGS, floorsAt, isOpen, medalOf, OPENS, PARTS, PER_MASTER, priceOfTry, STEPS, stepsIn, sumOf, TOP_FLOOR, TOP_MASTER, type CarvingData, type Tower } from "../game/carving.ts";
import { CLASSES } from "../game/hero.ts";
import { PLACES } from "../game/petArena.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, showBox } from "./ask.ts";
import { carvingData } from "./data.ts";
import { make } from "./dom.ts";
import { fill, line, link, press, tabsAt, type Spot } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { slot } from "./frame.ts";
import { Grid } from "./grid.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { PetTeamPanel } from "./petTeamPanel.ts";
import { tabRow } from "./tables.ts";

const NAME = "Không Gian Điêu Khắc";
const [CYAN, YELLOW] = ["#00ffff", "#f6ff0d"];
const PAGES = ["Không Gian Khiêu chiến", "Thăng cấp Khắc Văn"] as const;
const GUIDE = "Hướng dẫn:\n1.Pet xuất chiến phải đã khóa và không được vượt nhân vật 5 cấp\n2.Chọn pet vào khung, tối đa 5 pet (không trùng loại)\n3.Mỗi pet có AI riêng, không cài thì thao tác ngẫu nhiên";
/** The three signs of the tower, from the bottom. The one in the middle is always the lit one. */
const FLOOR_TOPS = [221, 151, 85] as const;
const PART_SPOTS = [[28, 83], [28, 169], [28, 255], [28, 341], [114, 83], [114, 169], [114, 255], [114, 341]] as const;
const CARVING_SPOTS = [[436, 71], [488, 145], [436, 226], [327, 226], [276, 145], [327, 71]] as const;
/** Stats of all carvings, then of the master, in the order and places of the original. */
const SUMS = [[1, 219, 318], [4, 327, 318], [5, 429, 318], [6, 535, 318], [7, 219, 339], [8, 327, 339], [9, 429, 339], [11, 535, 339], [13, 219, 360], [31, 309, 360], [32, 414, 360], [58, 535, 360]] as const;
const MASTER_SPOTS = [[219, 398], [346, 398], [498, 398], [219, 420], [411, 420]] as const;
const LONGEST_WAIT = 15_000;
/** The original cuts its sums after four places. */
const shortOf = (amount: number): string => String(Number(amount.toFixed(4)));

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
  private readonly grid = new Grid("Bảng xếp hạng", [28, 81, 189, 254], [["No", 24], ["NV", 71], ["Lv", 27], ["Nghề", 34], ["Tầng", 33]]);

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
    const tabs = tabsAt(tabRow(NAME, PAGES.map((name) => ({ name })), (index) => { this.tab = index; this.draw(); }), 13, 41, [142, 124]);
    this.box = originalWindow(NAME, { width: 680, height: 460 }, () => this.close(), tabs, at(make("div", "carving-back"), 10, 63, 660, 387), this.body);
    this.draw();
    showWindow(this.ui, this.box);
    this.work.read();
  }
  private close(): void { clearTimeout(this.waiting); this.waiting = undefined; dropWindow(this.box); this.box = undefined; }
  private draw(): void {
    const { now } = this.work;
    this.body.replaceChildren(...(now ? (this.tab === 0 ? this.tower(this.data!, now) : this.carvings(this.data!, now)) : [line("Đang tải...", [10, 200, 660, 24], { align: "center" })]));
  }
  private rules(words: string): void { showBox(this.ui, NAME, words, "Có"); }
  private setTeam(): void {
    this.teams.open({ title: "Thiết lập pet", guide: GUIDE, yes: "Lưu thiết lập", done: "Thiết lập thành công", open: PLACES, load: async () => this.work.now?.team ?? new Map(), save: (team) => this.work.save(team) });
  }
  private tower(data: CarvingData, now: Tower): readonly HTMLElement[] {
    this.grid.fill(this.work.climbers.map(({ name, level, kind, floor }, index) => ({ id: String(index), cells: [String(index + 1), name, String(level), CLASSES[kind] ?? "", String(floor)] })));
    const next = now.floor + 1;
    const [item, papers] = data.prizes[Math.min(next, TOP_FLOOR) - 1]!;
    const prize = at(make("div", "", slot(undefined)), 303, 321);
    const prizeName = line("", [303, 356, 200, 20]);
    see(sampleOf({ equipment: false, template: item, count: 1, bound: true })).then((seen) => { prize.replaceChildren(hint(slot(seen.item), () => explain(seen))); fill(prizeName, seen.item.name, 200); }, (error: unknown) => console.warn("A prize could not be shown.", error));
    const log = at(make("p", "tower-log scroll", this.work.log.join("\n")), 506, 78, 149, 268);
    queueMicrotask(() => { log.scrollTop = log.scrollHeight; });
    const floors = floorsAt(now.floor).flatMap((floor, index) => [at(make("div", `tower tower-${index + 1}`), 232, FLOOR_TOPS[index]!, 261, 58), line(`Tầng ${floor}`, [247, FLOOR_TOPS[index]! + 35, 120, 20], { color: CYAN })]);
    return [at(make("div", "tower-ring"), 10, 63, 660, 387), at(make("div", "well"), 20, 73, 205, 293), this.grid.element, line(`XH:  ${this.work.rank >= 0 ? this.work.rank + 1 : "Mở"}`, [25, 337, 188, 20]),
      ...floors, ...(now.floor > 0 ? [at(make("div", "tower-done"), 402, 220, 81, 56)] : []), at(make("div", "well"), 501, 73, 159, 278), log,
      line(`Phần thưởng tầng ${Math.min(next, TOP_FLOOR)}`, [260, 294, 200, 20], { align: "center", color: YELLOW }), prize, prizeName, line("Thưởng: ", [345, 321, 55, 20]), line(String(papers), [400, 321, 80, 20]),
      line(`Đổi miễn phí: ${now.exchanges}`, [43, 392, 128, 20]), line(`Dùng vàng để đổi: ${now.goldExchanges}`, [177, 392, 147, 20]),
      line(`Lượt chiến mua: ${now.bought}`, [384, 367, 160, 20]), line(`chiến miễn phí: ${now.free}`, [384, 392, 160, 20]),
      press("Thiết lập", [560, 358, 100, 25], "plain", () => this.setTeam()),
      press("Mua lượt", [596, 390, 64, 22], "plain", () => askBox(this.ui, NAME, `Xác định tiêu ${priceOfTry(now)} vàng để thêm lượt khiêu chiến?`, () => this.work.buyTry())),
      press("Đổi", [43, 415, 100, 25], "plain", () => askBox(this.ui, NAME, "Lượt đổi miễn phí sẽ dựa trên số tầng cao nhất chưa nhận thưởng. Số tầng càng cao phần thưởng nhận càng nhiều", () => this.work.exchange())),
      press("Dùng vàng để đổi", [174, 415, 100, 25], "plain", () => askBox(this.ui, NAME, "Xác định tiêu 25 vàng đổi 50 Văn Chỉ?", () => this.work.exchangeForGold())),
      link("Quy định", [302, 415, 74, 22], () => this.rules(data.towerRules)), press("Khiêu chiến", [384, 415, 276, 25], "plain", () => this.fight(now)),
      ...(this.waiting ? [at(make("div", "tower-wait", "Đang khiêu chiến…"), 10, 63, 660, 387)] : [])];
  }
  private fight(now: Tower): void {
    if (now.team.size === 0) return showBox(this.ui, NAME, "Phải thiết lập pet mới khiêu chiến tiếp", "Có");
    /** A refusal comes only as a note, so the button opens again by itself. */
    this.waiting = setTimeout(() => { this.waiting = undefined; if (this.box) this.draw(); }, LONGEST_WAIT);
    this.work.fight();
    this.draw();
  }
  private carvings(data: CarvingData, now: Tower): readonly HTMLElement[] {
    const stat = (id: number, amount: number): string => `${data.names[id]}: ${shortOf(amount)}`;
    const chosen = isOpen(now, this.carving) ? this.carving : 0;
    const [step, { stat: kind, amounts, costs }] = [now.steps[this.part]![chosen]!, data.parts[this.part]![chosen]!];
    const sums = sumOf(data, now);
    const centre = (words: string, top: number, color?: string): HTMLElement => line(words, [340, top, 152, 20], { align: "center", ...(color ? { color } : {}) });
    const parts = Array.from({ length: PARTS }, (_, part) => {
      const button = Object.assign(make("button", `carve-part part-${part}`), { type: "button", ariaPressed: String(part === this.part), ariaLabel: `Ô ${part + 1}, cấp ${now.steps[part]!.reduce((sum, one) => sum + one, 0)}` });
      button.addEventListener("click", () => { this.part = part; this.draw(); });
      const [left, top] = PART_SPOTS[part]!;
      return at(button, left, top, 78, 78);
    });
    const master = data.masters[now.master - 1] ?? [];
    return [at(make("div", "carve-circle"), 223, 40, 362, 265), at(make("div", "well"), 20, 73, 181, 367), at(make("div", "well"), 209, 296, 451, 146), ...parts,
      ...Array.from({ length: CARVINGS }, (_, at) => this.icon(data, now, at, chosen)).flat(),
      centre("Hiện tại", 136, YELLOW), centre(step > 0 ? stat(kind, amounts[step - 1]!) : "Trống", 153), centre("Cấp sau", 171, YELLOW), centre(step < STEPS ? stat(kind, amounts[step]!) : "MAX", 188),
      centre("Tiêu hao Văn Chỉ", 204, YELLOW), centre(step < STEPS ? String(costs[step]!) : "Trống", 227),
      hint(at(make("div", `carve-medal medal-${medalOf(now.master)}`), 209, 71, 72, 84), () => this.masterWords(data, now)), line(`Cấp ${now.master}`, [221, 94, 47, 20], { align: "center" }),
      link("Hướng dẫn", [573, 73, 87, 22], () => this.rules(data.carvingRules), { align: "right" }), line(`Lượng Văn Chỉ còn: ${now.papers}`, [500, 98, 160, 20], { align: "right" }),
      line("Tổng thuộc tính", [219, 299, 431, 20], { align: "center", color: YELLOW }), ...SUMS.flatMap(([id, left, top]) => (sums.has(id) ? [line(stat(id, sums.get(id)!), [left, top, 104, 18] satisfies Spot)] : [])),
      line("Tổng thuộc tính Đại Sư Điêu Khắc", [219, 379, 431, 20], { align: "center", color: YELLOW }), ...master.map(([id, amount], index) => line(stat(id, amount), [...MASTER_SPOTS[index]!, 125, 18]))];
  }
  private icon(data: CarvingData, now: Tower, index: number, chosen: number): readonly HTMLElement[] {
    const [[left, top], { stat }, step, open] = [CARVING_SPOTS[index]!, data.parts[this.part]![index]!, now.steps[this.part]![index]!, isOpen(now, index)];
    const button = Object.assign(make("button", "carving", ...(open ? [Object.assign(make("img"), { src: `/art/icons/${data.icons[stat]!}`, alt: "" })] : [])), { type: "button", ariaPressed: String(open && index === chosen), ariaLabel: `${data.names[stat]!} cấp ${step}`, disabled: !open });
    button.addEventListener("click", () => { this.carving = index; this.draw(); });
    const words = (told: string, top: number): HTMLElement => { const one = line(told, [left + 2, top, 68, 16], { align: "center" }); one.classList.add("carving-words"); return one; };
    if (!open) return [at(button, left, top, 66, 66), words(`Mở tầng ${OPENS[index]!}`, top + 40)];
    const up = at(Object.assign(make("button", "carving-up"), { type: "button", ariaLabel: `Thăng cấp ${data.names[stat]!}` }), left + 52, top + 47, 18, 18);
    up.addEventListener("click", () => askBox(this.ui, NAME, "Xác định thăng cấp Khắc Văn?", () => this.work.carve(this.part, index)));
    return [at(button, left, top, 66, 66), words(data.names[stat]!, top + 40), words(step > 0 ? `Lv.${step}` : "Khóa", top + 51), ...(step < STEPS ? [hint(up, "Nhấp để thăng cấp")] : [])];
  }
  private masterWords({ masters, names }: CarvingData, now: Tower): string {
    if (now.master >= TOP_MASTER) return "Đã đầy";
    const need = (now.master + 1) * PER_MASTER;
    return [`Tổng cấp tất cả Khắc Văn đạt lv${need}`, `Hiện tại ${stepsIn(now)}/${need}`, "Hiệu quả sau:", ...masters[now.master]!.map(([id, amount]) => `${names[id]} tổng tăng: ${amount}`)].join("\n");
  }
}
