/** "Tiểu Tinh Linh": the fairies of the player with their numbers, and the ways to raise, feed, teach and dress them. */
import "./fairyPanel.css";
import { addedBy, Fairies, inOrder, LEAST_LEVEL, ownGrowth, POINTS, pointsOf, QUALITIES, qualityOf, sharesOf, stepOf, type Fairy } from "../game/fairies.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox } from "./ask.ts";
import { fairyData } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { FairyGain, FairyGrowth, FairyMeal } from "./fairyCare.ts";
import { FairyLooks } from "./fairyLooks.ts";
import { FairyOrder, FairySkills } from "./fairySkills.ts";
import { fairyDoll, fairyFigure, field, FairyWindow, levelsOf, nameOf, type House } from "./fairyWindow.ts";
import { button } from "./frame.ts";
import guards from "./original/petfight.webp";
import rests from "./original/petrest.webp";
import { at, pager } from "./original.ts";
import { art } from "./starParts.ts";

const ON_PAGE = 5;
const GUARD_WORDS = "Nhấp đổi trạng thái tiểu tinh linh (Thủ hộ/ Nghỉ)";
const FOOD_WORDS = "Độ no của Tinh Linh sẽ ảnh hưởng đến Lực Thủ Hộ. Có thể dùng cách Nuôi dưỡng hoặc nguyên liệu chế tạo để tăng Lực Thủ Hộ.";
const QUALITY_WORDS = "Tăng cấp độ trưởng thành của Tinh Linh có thể tăng được Thiên Chất cho Tinh Linh.";
const LENT_WORDS = "Thuộc tính của Tinh Linh sẽ ảnh hưởng đến thuộc tính của nhân vật.";
type Tool = "growth" | "meal" | "skills" | "order" | "gain" | "looks";

class FairyHome extends FairyWindow {
  private readonly figure = fairyFigure();
  private readonly tools: Readonly<Record<Tool, FairyWindow>>;
  private readonly pages = pager((step) => { this.page += step; this.draw(); });
  private page = 0;
  constructor(house: House) {
    super(house, "Tiểu Tinh Linh", 300, 400);
    this.tools = { growth: new FairyGrowth(house), meal: new FairyMeal(house), skills: new FairySkills(house, () => this.use("order")), order: new FairyOrder(house), gain: new FairyGain(house), looks: new FairyLooks(house) };
  }
  override close(): void {
    for (const tool of Object.values(this.tools)) tool.close();
    super.close();
  }
  private choose(id: number): void {
    this.chosen = id;
    for (const tool of Object.values(this.tools)) { tool.chosen = id; if (tool.isOpen && tool !== this.tools.looks) tool.open(); }
    this.draw();
  }
  /** One window beside this one at a time, as in the original. Only the order of the skills stands by itself. */
  private use(name: Tool): void {
    const tool = this.tools[name];
    if (name !== "order") for (const other of Object.values(this.tools)) if (other !== tool && other !== this.tools.order) other.close();
    tool.chosen = this.chosen;
    if (tool.isOpen) tool.close(); else tool.open();
  }
  protected draw(): void {
    const { house, isBusy } = this;
    const all = inOrder(house.fairies.all);
    const fairy = this.fairy ?? all[0];
    if (fairy && fairy.id !== this.chosen) return this.choose(fairy.id);
    const pages = Math.max(1, Math.ceil(all.length / ON_PAGE));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.pages.show(this.page, pages);
    const list = make("nav", "well fairy-names", ...all.slice(this.page * ON_PAGE, (this.page + 1) * ON_PAGE).map((one) => {
      const [, growth] = levelsOf(house, one);
      const name = make("button", "", Object.assign(make("img"), { src: one.guards ? guards : rests, alt: one.guards ? "Thủ hộ" : "Nghỉ" }), make("span", "", nameOf(house, one)));
      name.type = "button";
      name.dataset.quality = String(qualityOf(growth));
      name.ariaPressed = String(one.id === this.chosen);
      name.addEventListener("click", () => this.choose(one.id));
      return name;
    }));
    list.ariaLabel = "Các tinh linh";
    const kind = fairy && house.data.kinds[fairy.kind];
    if (kind) this.figure.show(kind[1], kind[2]);
    const open = (words: string, tool: Tool, tip = ""): HTMLButtonElement => { const press = button(words, "pay", () => this.use(tool)); press.disabled = !fairy && tool !== "looks"; press.title = tip; return press; };
    const guard = button(fairy?.guards ? "Nghỉ" : "Thủ hộ", "pay", () => { if (fairy) this.guard(fairy); });
    guard.disabled = isBusy || !fairy;
    guard.title = GUARD_WORDS;
    this.body.replaceChildren(at(make("div", "well"), 14, 40, 135, 135), at(art("fairy"), 19, 45, 128, 128), ...(kind ? [at(fairyDoll(this.figure), 14, 40, 135, 135)] : []), at(open("Kỹ Năng", "order"), 81, 148, 57, 20),
      at(list, 162, 41, 128, 109), at(this.pages.view, 164, 154, 126), at(guard, 134, 176, 58, 26), at(open("Cho ăn", "meal", "Tăng Độ no và thăng cấp kinh nghiệm cho Tiểu Tinh Linh."), 197, 176, 55, 26), ...this.numbers(fairy),
      at(open("Hiệu quả", "gain"), 220, 323, 70, 26), at(open("Nuôi dưỡng", "growth"), 30, 367, 84, 26), at(open("Học skill", "skills"), 117, 367, 78, 26), at(open("Hoán đổi", "looks"), 205, 367, 68, 26));
  }
  private numbers(fairy: Fairy | undefined): readonly HTMLElement[] {
    const { house } = this;
    const [level, growth] = fairy ? levelsOf(house, fairy) : [0, 0];
    const line = (name: string, value: HTMLElement, x: number, y: number, room: number, from: number, width: number, tip = ""): readonly HTMLElement[] => {
      const label = make("span", "fairy-label", name);
      label.title = value.title = tip;
      return [at(label, x, y, room, 18), at(value, from, y, width, 18)];
    };
    const step = fairy && stepOf(fairy.exp, house.data.levels);
    const [quality, fed] = sharesOf(growth, fairy?.food ?? 0);
    const say = (words: string | number): string => (fairy ? String(words) : "");
    const centre = (value: HTMLElement): HTMLElement => { value.classList.add("fairy-centre"); return value; };
    const tight = (value: HTMLElement): HTMLElement => { value.style.fontSize = "10px"; return value; };
    return [...line("Cấp", field(say(level)), 19, 180, 40, 60, 65), ...line("Thiên chất", tight(field(say(QUALITIES[qualityOf(growth)]!))), 1, 201, 58, 60, 65, QUALITY_WORDS), ...line("Độ no", field(say(Math.round((fairy?.food ?? 0) / 100))), 134, 201, 77, 216, 65, FOOD_WORDS),
      ...POINTS.flatMap(([key, name], row) => {
        const tip = `Ảnh hưởng đến điểm ${name} của Tinh Linh`;
        return [...line(name, field(fairy ? String(pointsOf(fairy, key, level, growth)) : ""), 19, 222 + row * 21, 40, 60, 65), ...line(`${name} tr.thành`, fairy ? field(String(ownGrowth(fairy, key)), `+${addedBy(growth)}`) : field(""), 130, 222 + row * 21, 84, 216, 65, tip)];
      }),
      ...line("Lực bảo vệ", centre(field(say(`${quality}% * ${fed}%`))), 6, 327, 62, 69, 140, LENT_WORDS), ...line("Kinh Nghiệm", centre(field(say(step ? `${step.now}/${step.most}` : "Cấp cao nhất"))), 1, 348, 67, 69, 218)];
  }
  private guard(fairy: Fairy): void {
    const { fairies, ui } = this.house;
    const go = (): void => this.act(() => fairies.guard(fairy.id, !fairy.guards), "Chưa đổi được trạng thái.");
    if (fairy.guards || fairy.bound) return go();
    askBox(ui, "Thủ hộ", "Tiểu Tinh Linh được kích hoạt mặc định là khóa，xác nhận kích hoạt？", "Đồng ý", go);
  }
}

export class FairyPanel {
  private home: FairyHome | undefined;
  private readonly fairies: Fairies;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) { this.fairies = new Fairies(session); }
  toggle(): void {
    if (this.home?.isOpen) return this.home.close();
    if (numberOf(this.session.self, "level") < LEAST_LEVEL) return this.tell(`Cấp ${LEAST_LEVEL} trở lên mới có tinh linh.`);
    void this.open().catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async open(): Promise<void> {
    const [data] = await Promise.all([fairyData(), this.fairies.read()]);
    this.home ??= new FairyHome({ session: this.session, ui: this.ui, fairies: this.fairies, data, tell: this.tell });
    this.home.open();
  }
}
