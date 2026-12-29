/** The skill places of a pet, as in the original: the box of a skill shows under the mouse, and small buttons beside it open a place, raise a skill or clear it. Books are read in the training window. */
import { ERASER, openingCost, raising } from "../game/petCare.ts";
import { CLOSED, idOf, skillPlaces, type Pet } from "../game/pets.ts";
import { lying, Places } from "../game/items.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, askPassword, attempt } from "./ask.ts";
import { itemRow, number, skillFacts, skillRow, type SkillRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button, type ButtonKind } from "./frame.ts";
import { hint } from "./hover.ts";
import { skillTip } from "./tips.ts";
import { at } from "./original.ts";

/** The original shows five places at a time, each 42 dots high. */
const [ON_PAGE, STEP] = [5, 42];
const PAGES = ["Kỹ năng 1", "Kỹ năng 2", "Kỹ năng 3"];
const SECOND = "Mã bảo vệ (Mặc định: 123456)";
const HIGHEST = "Kỹ năng này đã đạt cấp cao nhất!";

export class PetSkills {
  readonly box = make("div", "pet-learning");
  private shown = 0;
  private page = 0;
  private turn = 0;
  private pet: Pet = {};
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  draw(pet: Pet): void {
    if (idOf(pet) !== this.shown) [this.shown, this.page] = [idOf(pet), 0];
    this.pet = pet;
    this.fill(pet).catch(this.failed);
  }
  private readonly failed = (error: unknown): void => this.tell(wordsOf(error));
  private run(asked: Promise<unknown>, words: string): void { void attempt(this.session, this.tell, asked, words); }

  private async fill(pet: Pet): Promise<void> {
    const turn = ++this.turn;
    const first = this.page * ON_PAGE;
    const places = skillPlaces(pet).slice(first, first + ON_PAGE);
    const rows = await Promise.all(places.map((id) => (id > 0 ? skillRow(id) : undefined)));
    if (turn !== this.turn) return;
    const heads = make("div", "tabs side", ...PAGES.map((name, index) => {
      const head = make("button", "", String(index + 1));
      Object.assign(head, { type: "button", title: name, ariaLabel: name });
      head.ariaSelected = String(index === this.page);
      head.addEventListener("click", () => { this.page = index; this.draw(this.pet); });
      return head;
    }));
    this.box.replaceChildren(at(heads, 1, 3), ...places.flatMap((id, index) => this.line(pet, first + index + 1, id, rows[index], index)));
  }
  private line(pet: Pet, place: number, id: number, row: SkillRow | undefined, index: number): readonly HTMLElement[] {
    const [name, icon] = row ?? [id > 0 ? `Chiêu ${id}` : "", ""];
    const plate = make("div", id > 0 ? "plate" : "plate empty", ...(icon ? [Object.assign(make("img"), { src: `/art/icons/${icon}`, alt: "", width: 32, height: 32 })] : [make("i", "slot")]), name);
    if (id > 0) { plate.tabIndex = 0; hint(plate, () => skillTip(id, true)); }
    const small = (words: string, kind: ButtonKind, y: number, press: () => void): HTMLElement => {
      const deed = button(words, kind, press);
      deed.classList.add("small");
      return at(deed, 183, y + index * STEP, 41, 19);
    };
    const deeds = id > 0 ? [small("Xóa", "pay", 3, () => void this.clear(pet, place, name).catch(this.failed)), small("Nâng", "plain", 23, () => void this.raise(pet, place, id, name).catch(this.failed))]
      : id === CLOSED && openingCost(pet, place) ? [small("Mở", "main", 12, () => this.open(pet, place))] : [];
    return [at(plate, 28, 2 + index * STEP, 152, 40), ...deeds];
  }

  private open(pet: Pet, place: number): void {
    const cost = openingCost(pet, place)!;
    const { self } = this.session;
    if (numberOf(self, "goldBind") + numberOf(self, "gold") < cost) return this.tell(`Mở ô kỹ năng này cần ${number.format(cost)} vàng hoặc kim phiếu!`);
    askBox(this.ui, "Mở ô kỹ năng", `Xác nhận trả ${number.format(cost)} vàng để mở ô kỹ năng này?`, "Đồng ý", () => this.run(this.session.openPetSkill(idOf(pet), place), "Chưa mở được ô này. Hãy xem lại K.phiếu và vàng."));
  }
  private owned(template: number): number {
    const { things } = this.session;
    return [Places.bag, Places.pet].flatMap((range) => [...lying(things, range).values()]).reduce((sum, one) => (!one.equipment && one.template === template ? sum + one.count : sum), 0);
  }
  private async nameOf(template: number): Promise<string> { return (await itemRow(false, template))?.[0] ?? `Vật phẩm ${template}`; }
  private async clear(pet: Pet, place: number, name: string): Promise<void> {
    if (this.owned(ERASER) < 1) return this.tell(`Xóa kỹ năng pet cần ${await this.nameOf(ERASER)} x1!`);
    if (numberOf(pet, "binded") <= 0) return this.tell("Khóa pet rồi mới xóa được kỹ năng.");
    askBox(this.ui, "Xóa kỹ năng", `Xác nhận xóa kỹ năng ${name}?`, "Đồng ý", () => askPassword(this.ui, "Xóa kỹ năng", SECOND, "Đồng ý",
      (word) => this.run(this.session.clearPetSkill(idOf(pet), place, word), "Chưa xóa được kỹ năng này. Hãy xem lại mật khẩu cấp 2.")));
  }
  private async raise(pet: Pet, place: number, id: number, name: string): Promise<void> {
    const cost = raising(pet, (await skillFacts(id))?.level ?? 0);
    if (!cost) return this.tell(HIGHEST);
    if (this.owned(cost.item) < cost.count) return this.tell(`Thăng cấp kỹ năng này cần ${await this.nameOf(cost.item)} x ${cost.count}!`);
    askBox(this.ui, "Thăng cấp kỹ năng", `Xác nhận thăng cấp kỹ năng ${name}?`, "Đồng ý", () => this.run(this.session.raisePetSkill(idOf(pet), place), "Chưa thăng cấp được kỹ năng này."));
  }
}
