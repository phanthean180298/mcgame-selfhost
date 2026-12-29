/** "Chế Tạo": the levels and recipes of the secret treasures, and the materials for the one that is chosen. */
import { materialsFor, SKILL_POINTS, tryPrice, type Recipe } from "../game/deco.ts";
import { askBox, showBox } from "./ask.ts";
import { GAIN, heading, YELLOW, type Host, type Page, well } from "./decoParts.ts";
import { make } from "./dom.ts";
import { adder, box, fill, line, press, rule } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { slot } from "./frame.ts";
import { see, type Seen } from "./itemView.ts";
import { at } from "./original.ts";

const TITLE = "Hồn Khí Vương Tộc";
const FULL_NAMES = ["Thái Cổ Thần Binh", "Thái Cổ Chiến Trang", "Thái Cổ Pháp Sức", "Cổ Tịch Vô Ưu", "Di Vật Thánh Điện", "Mật Bảo Hang Động", "Mật Bảo Đại Mạc", "Mật Bảo Di Cảnh", "Mật Bảo Liệt Diễm", "Mật Bảo Lang Huyệt", "Mật Bảo Lạc Viên"] as const;
const LEVELS = [1, 2, 3, 4, 5, 6] as const;
const NEEDS = 6;
const [LOCKED, GREEN] = ["#ff0000", "#00ff00"];
/** The left edge of the third part. */
const LEFT = 294;
export interface Around { toBag(): void; /** A treasure was made: the book may have changed. */ made(): void }

export class MakingPage implements Page {
  private level = 1;
  private recipe = 0;
  private onlyLearned = false;
  private isFilled = true;
  private readonly seen = new Map<string, Promise<Seen>>();
  constructor(private readonly around: Around) {}

  private material(template: number, color: number, count: number): HTMLElement {
    const key = `${template}-${color}-${count}`;
    if (!this.seen.has(key)) this.seen.set(key, see({ ...sampleOf({ equipment: false, template, count, bound: false }), color }));
    const place = make("span", "", slot(undefined));
    this.seen.get(key)!.then(({ item }) => place.replaceChildren(slot(item, () => undefined))).catch((error: unknown) => { this.seen.delete(key); console.warn("A material could not be shown.", error); });
    return place;
  }
  /** One line of the two lists: yellow behind black words when it is chosen, red when it is out of reach. */
  private row(words: string, width: number, isChosen: boolean, isOpen: boolean, done: () => void): HTMLElement {
    const element = Object.assign(make("button", "deco-row"), { type: "button" });
    fill(element, words, width);
    element.style.width = `${width}px`;
    if (isChosen) element.ariaCurrent = "true"; else if (!isOpen) element.style.color = LOCKED;
    element.addEventListener("click", done);
    return element;
  }
  draw(host: Host): readonly HTMLElement[] {
    const { data, calls } = host;
    const { making } = calls;
    const recipes = data.recipes.filter(({ id, level }) => level === this.level && (!this.onlyLearned || making.learned.has(id)));
    const recipe = recipes.find(({ id }) => id === this.recipe);
    const levels = LEVELS.map((level) => this.row(`Chế Tạo Mật Bảo Cấp ${level}`, 125, level === this.level, level <= making.level, () => { [this.level, this.recipe] = [level, 0]; host.redraw(); }));
    const names = recipes.map(({ id, kind, level }) => this.row(`${FULL_NAMES[kind - 1]} Cấp ${level}`, 134, id === recipe?.id, making.learned.has(id), () => { [this.recipe, this.isFilled] = [id, true]; host.redraw(); }));
    return [
      well([5, 9, 125, 310]), ...heading("Kỹ năng chế tạo", [5, 10, 125], { size: 12, wide: 125 }), at(make("div", "deco-rows wide", ...levels), 5, 38, 125, 160), line("Độ thuần thục：", [5, 253, 125, 18], { align: "center" }), line(`${making.points}/${SKILL_POINTS[making.level - 1] ?? "--"}`, [5, 272, 125, 18], { align: "center", color: GAIN }),
      well([137, 9, 150, 310]), ...heading("Danh sách chế tạo", [137, 10, 150], { size: 12 }), at(make("div", "scroll deco-rows", ...names), 145, 40, 135, 240), rule(137, 283, 150), box("Chỉ hiển thị đã học", [154, 286, 132, 20], this.onlyLearned, () => { this.onlyLearned = !this.onlyLearned; host.redraw(); }),
      well([LEFT, 9, 250, 310]), ...this.materials(host, recipe), ...this.start(host, recipe),
    ];
  }
  private head(words: string, top: number): readonly HTMLElement[] { return [line(words, [LEFT + 10, top, 200, 18], { color: YELLOW }), rule(LEFT + 10, top + 21, 100)]; }
  private materials(host: Host, recipe: Recipe | undefined): readonly HTMLElement[] {
    const has = recipe ? materialsFor(recipe, host.session.things) : [];
    const row = (top: number, isThere: (index: number) => boolean): readonly HTMLElement[] => Array.from({ length: NEEDS }, (_, index) => {
      const need = recipe?.needs[index];
      return at(need && isThere(index) ? this.material(need[0], need[2], need[1]) : slot(undefined), LEFT + 10 + index * 38, top, 34, 34);
    });
    const fillIn = (): void => { this.isFilled = true; if (has.includes(undefined)) host.tell("Nguyên liệu không đủ"); host.redraw(); };
    return [
      ...this.head("Đặt nguyên liệu", 18), ...row(47, () => true), ...this.head("Đặt nguyên liệu", 93), ...row(122, (index) => this.isFilled && has[index] !== undefined),
      Object.assign(press("Tự động đặt nguyên liệu", [LEFT + 84, 164, 142, 23], "plain", fillIn), { disabled: host.isBusy }),
    ];
  }
  private start(host: Host, recipe: Recipe | undefined): readonly HTMLElement[] {
    return [
      ...this.head("Chế tạo", 203), ...(recipe ? [line(`${FULL_NAMES[recipe.kind - 1]} Cấp ${recipe.level}`, [LEFT + 10, 230, 128, 18], { color: GREEN }), line("(Cấp sao ngẫu nhiên)", [LEFT + 138, 230, 110, 18])] : []),
      line("Số lần chế tạo còn：", [LEFT + 48, 254, 116, 18], { color: GAIN }), line(String(host.calls.tries), [LEFT + 160, 254, 26, 18], { color: GAIN }), Object.assign(adder("Mua thêm lần chế tạo", LEFT + 186, 254, () => this.buyTry(host)), { disabled: host.isBusy }),
      Object.assign(press("Chế tạo Mật Bảo", [LEFT + 38, 286, 98, 23], "plain", () => this.make(host, recipe)), { disabled: host.isBusy }), press("Túi Mật Bảo", [LEFT + 151, 286, 74, 23], "plain", () => this.around.toBag()),
    ];
  }
  private make(host: Host, recipe: Recipe | undefined): void {
    if (!recipe) return host.tell("Chọn Mật Bảo cần chế tạo");
    if (!host.calls.making.learned.has(recipe.id)) return host.tell("Bạn chưa học công thức này.");
    const things = materialsFor(recipe, host.session.things).filter((one) => one !== undefined);
    if (things.length < recipe.needs.length) return showBox(host.ui, TITLE, "Không đủ nguyên liệu");
    host.act(async () => { await host.calls.make(recipe, things); this.around.made(); });
  }
  private buyTry(host: Host): void {
    const cost = tryPrice(host.calls.bought);
    if (cost === undefined) return showBox(host.ui, TITLE, "Đã hết số lần mua");
    askBox(host.ui, TITLE, `Xác nhận mất ${cost} vàng để mua 1 lần chế tạo`, () => host.act(() => host.calls.buyTry()));
  }
}
