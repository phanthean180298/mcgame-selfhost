/** The twenty skills of a fairy, learned from books, and the order in which it uses the active ones. */
import { IN_LIST, LISTS, SKILL_PLACES, UP_BOOK, withSkill, type Fairy, type Order } from "../game/fairies.ts";
import { bagOf } from "../game/workshop.ts";
import { askBox } from "./ask.ts";
import { skillRow, type SkillRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { FairyWindow, levelsOf, nameOf, type House } from "./fairyWindow.ts";
import { button } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, pager, tick } from "./original.ts";
import { thingSlot } from "./starParts.ts";
import { skillTip } from "./tips.ts";

const [ON_PAGE, TOP_LEVEL, ACTIVE] = [4, 3, 1];
const PAGES = SKILL_PLACES / ON_PAGE;
interface Known { readonly id: number; readonly row: SkillRow; readonly level: number }
/** Levels of one skill follow each other in the table, so the names before it tell the level. */
async function known(id: number): Promise<Known | undefined> {
  const [row, one, two] = await Promise.all([skillRow(id), skillRow(id - 1), skillRow(id - 2)]);
  if (!row) return undefined;
  return { id, row, level: one?.[0] !== row[0] ? 1 : two?.[0] !== row[0] ? 2 : TOP_LEVEL };
}
const picture = ({ row }: Known): HTMLElement => Object.assign(make("img"), { src: `/art/icons/${row[1]}`, alt: "", width: 32, height: 32 });
function skillSlot(one: Known | undefined, name: string, press?: () => void): HTMLElement {
  const view = make("button", "slot", ...(one ? [picture(one)] : []));
  Object.assign(view, { type: "button", ariaLabel: one ? `${one.row[0]}, cấp ${one.level}` : name });
  if (press) view.addEventListener("click", press); else view.disabled = !one;
  return one ? hint(view, () => skillTip(one.id)) : view;
}
const line = (words: string, className = "fairy-words"): HTMLElement => make("p", className, words);

/** Draws after the skill table is read, unless something newer was asked for in the meantime. */
abstract class SkillWindow extends FairyWindow {
  private turn = 0;
  protected draw(): void {
    const { fairy } = this;
    if (!fairy) return this.close();
    const turn = ++this.turn;
    Promise.all(fairy.skills.map((id) => (id > 0 ? known(id) : undefined))).then((skills) => { if (turn === this.turn && this.box) this.fill(fairy, skills); }).catch((error: unknown) => this.house.tell(wordsOf(error)));
  }
  protected abstract fill(fairy: Fairy, skills: readonly (Known | undefined)[]): void;
}

export class FairySkills extends SkillWindow {
  private page = 0;
  private picked = 0;
  constructor(house: House, private readonly arrange: () => void) { super(house, "Học skill", 300, 400); }
  protected fill(fairy: Fairy, skills: readonly (Known | undefined)[]): void {
    const { house, isBusy, page } = this;
    const heads = make("div", "tabs side fairy-pages", ...Array.from({ length: PAGES }, (_, index) => {
      const head = make("button", "", String(index + 1));
      Object.assign(head, { type: "button", ariaLabel: `Trang kỹ năng ${index + 1}` });
      head.ariaSelected = head.ariaPressed = String(index === page);
      head.addEventListener("click", () => { this.page = index; this.draw(); });
      return head;
    }));
    const lines = Array.from({ length: ON_PAGE }, (_, index) => {
      const [place, y] = [page * ON_PAGE + index, 222 + index * 42];
      const one = skills[place];
      const plate = at(make("div", "well"), 46, y, 150, 41);
      if (!one) return [plate, at(skillSlot(undefined, "Chưa học"), 51, y + 3)];
      const up = button("Thăng", "pay", () => this.raise(fairy, place, one));
      up.disabled = isBusy;
      const levels = make("span", "fairy-levels", ...Array.from({ length: TOP_LEVEL }, (__, level) => make("i", level < one.level ? "on" : "", String(level + 1))));
      return [plate, at(skillSlot(one, ""), 51, y + 3), at(line(one.row[0], "fairy-words fairy-skill"), 88, y + 3, 57, 34), at(levels, 146, y + 7, 48, 26), at(up, 222, y + 1, 46, 19)];
    }).flat();
    const books = bagOf(house.session.things, ({ equipment, template }) => !equipment && house.data.books[template] !== undefined);
    const place = books.findIndex(({ id }) => id === this.picked);
    const book = books[place];
    /** A book is dragged here in the original. A press takes the next one of the bag. */
    const used = thingSlot("Bí Kíp Tinh Linh", book, 139, 178, () => {
      const next = books[(place + 1) % books.length];
      if (!next) return house.tell("Trong túi không có Bí Kíp Tinh Linh.");
      this.picked = next.id;
      this.draw();
    });
    const [level, growth] = levelsOf(house, fairy);
    const learn = button("Học", "pay", () => {
      if (!book) return house.tell("Vui lòng sử dụng đúng vật phẩm!");
      if (growth < house.data.books[book.template]!) return house.tell("Cấp độ tinh linh quá thấp, không thể nắm bắt tuyệt kỹ này！");
      this.act(() => house.fairies.teach(fairy.id, book.id), "Học kỹ năng thất bại！");
    });
    learn.disabled = isBusy;
    this.body.replaceChildren(at(make("p", "scroll fairy-guide", house.data.guides[0] ?? ""), 20, 33, 260, 110),
      at(line(nameOf(house, fairy)), 26, 149, 102), at(line("Bí Kíp Tinh Linh"), 112, 153, 90), at(button("Thiết lập", "pay", this.arrange), 204, 150, 61, 20),
      at(line(`Cấp:${level}`), 26, 171, 80), at(line(`Cấp độ:${growth}`), 26, 199, 80), used, at(learn, 214, 180, 51, 23), at(heads, 23, 223), ...lines);
  }
  private raise(fairy: Fairy, place: number, { level, row }: Known): void {
    const { fairies, session, tell, ui } = this.house;
    if (level >= TOP_LEVEL) return tell("Kỹ năng này đã đạt cấp cao nhất!");
    const need = level === 1 ? 1 : 3;
    const own = bagOf(session.things, ({ equipment, template }) => !equipment && template === UP_BOOK).reduce((sum, { count }) => sum + count, 0);
    if (own < need) return tell(`Thăng cấp kỹ năng này cần Sách Huấn Luyện Truyền Nhân x ${need}!`);
    askBox(ui, "Học skill", `Xác nhận thăng cấp kỹ năng ${row[0]}?`, "Đồng ý", () => this.act(() => fairies.raiseSkill(fairy.id, place + 1), "Thăng cấp kỹ năng thất bại！"));
  }
}

const IN_VIEW = 7;
export class FairyOrder extends SkillWindow {
  private draft: Order | undefined;
  private of = 0;
  private page = 0;
  private place: readonly [list: number, place: number] = [0, 0];
  private readonly pages = pager((step) => { this.page += step; this.draw(); });
  constructor(house: House) { super(house, "Thiết lập", 420, 400); this.pages.view.classList.add("fairy-turner"); }
  private get isChanged(): boolean { return this.draft !== undefined && JSON.stringify(this.draft) !== JSON.stringify(this.fairy?.order); }
  protected override leave(): void {
    if (this.isChanged && this.fairy) askBox(this.house.ui, "Thiết lập", "Đã sửa đổi thiết lập, nhưng chưa Lưu, xác nhận Lưu?", "Lưu", () => { this.save(); this.close(); }, () => this.close());
    else this.close();
  }
  override close(): void { this.draft = undefined; super.close(); }
  private save(): void {
    const { draft, fairy, house } = this;
    if (draft && fairy) this.act(async () => { await house.fairies.arrange(fairy.id, draft); house.tell("Đã lưu thiết lập."); }, "Chưa lưu được.");
  }
  private change(next: Order): void { this.draft = next; this.draw(); }
  protected fill(fairy: Fairy, skills: readonly (Known | undefined)[]): void {
    if (this.of !== fairy.id || !this.draft) [this.of, this.draft] = [fairy.id, fairy.order];
    const { draft, place: [list, place] } = this;
    const active = skills.filter((one): one is Known => one !== undefined && one.row[2] === ACTIVE);
    const pages = Math.max(1, Math.ceil(active.length / IN_VIEW));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.pages.show(this.page, pages);
    const put = (one: Known): void => {
      const isTwice = draft.lists[list]!.some((id, index) => index !== place && active.find((other) => other.id === id)?.row[0] === one.row[0]);
      if (isTwice) return this.house.tell("Không thể đặt kỹ năng cùng loại vào 1 nhóm!");
      this.place = [list, Math.min(IN_LIST - 1, place + 1)];
      this.change(withSkill(draft, list, place, one.id));
    };
    const left = active.slice(this.page * IN_VIEW, (this.page + 1) * IN_VIEW).flatMap((one, index) => [at(skillSlot(one, "", () => put(one)), 22, 63 + index * 43), at(line(one.row[0], "fairy-words fairy-skill"), 59, 63 + index * 43, 66, 34)]);
    const rows = Array.from({ length: LISTS }, (_, row) => {
      const y = 173 + row * 72;
      const cells = draft.lists[row]!.map((id, index) => {
        const one = active.find((other) => other.id === id);
        const isHere = row === list && index === place;
        const cell = skillSlot(one, `Thứ tự ${row + 1}, vị trí ${index + 1}: trống`, () => { this.place = [row, index]; if (isHere && id) this.change(withSkill(draft, row, index, 0)); else this.draw(); });
        cell.ariaPressed = String(isHere);
        cell.append(make("b", "fairy-turn", String(index + 1)));
        return at(cell, 143 + index * 40, y + 23);
      });
      const isUsed = draft.used === row;
      const use = button("Dùng", "pay", () => this.change({ ...draft, used: row }));
      use.classList.toggle("fairy-used", isUsed);
      use.ariaPressed = String(isUsed);
      const clear = button("Bỏ", "pay", () => this.change({ used: draft.used, lists: draft.lists.map((one, index) => (index === row ? one.map(() => 0) : one)) }));
      return [at(make("div", isUsed ? "well fairy-used" : "well"), 135, y + 15, 260, 50), at(line(`Thứ tự${row + 1}`), 142, y, 100, 18), ...cells, at(use, 340, y + 21, 45, 19), at(clear, 340, y + 41, 45, 19)];
    }).flat();
    const none = tick("Không dùng tất cả", draft.used < 0, () => this.change({ ...draft, used: draft.used < 0 ? 0 : -1 }));
    none.classList.add("fairy-none");
    const save = button("Lưu", "pay", () => this.save());
    save.disabled = this.isBusy;
    this.body.replaceChildren(at(make("div", "well"), 10, 35, 120, 358), at(line("Chọn kỹ năng"), 15, 39, 103), ...left, at(this.pages.view, 27, 372, 86, 16), at(make("p", "well scroll fairy-guide"), 137, 35, 265, 107), at(make("p", "scroll fairy-guide", this.house.data.guides[1] ?? ""), 147, 45, 250, 87),
      at(make("div", "well"), 132, 142, 270, 250), at(line("Chọn thứ tự kỹ năng"), 209, 147, 130), at(save, 342, 149, 40, 22), at(none, 291, 171), ...rows);
  }
}
