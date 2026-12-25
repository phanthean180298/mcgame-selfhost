/** The skill places of a pet: open one with gold, read a book into an empty one, or clear one. */
import { isPetBook, openingCost, whyNotRead } from "../game/petCare.ts";
import { CLOSED, idOf, skillPlaces, type Pet } from "../game/pets.ts";
import { lying, Places } from "../game/items.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askIn, attempt, secondPassword } from "./ask.ts";
import { number, petSkillWords, skillRow, type SkillRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { choose as chooseIn, type FightChoice } from "./forFight.ts";
import { button } from "./frame.ts";
import { hint } from "./hover.ts";
import { skillTip } from "./tips.ts";
import { at } from "./original.ts";
import type { Explain } from "./petGear.ts";
import { explain, see } from "./itemView.ts";
import { twice } from "./twice.ts";

const PASSIVE = 2;
/** The original shows five places at a time, each 42 dots high. */
const [ON_PAGE, STEP] = [5, 42];
const PAGES = ["Kỹ năng 1", "Kỹ năng 2", "Kỹ năng 3"];

export class PetSkills {
  readonly box = make("div", "pet-learning");
  private place = 0;
  private shown = 0;
  private page = 0;
  private turn = 0;
  private pet: Pet = {};
  /** Set while the skills are chosen for a turn of a fight. */
  choice: FightChoice<number> | undefined;
  constructor(private readonly session: Session, private readonly explain: Explain, private readonly choose: () => void, private readonly tell: (words: string) => void) {}

  forget(): void { this.place = 0; this.draw(this.pet); }
  /** Goes to the first empty place, for reading a book. */
  read(): void {
    const empty = skillPlaces(this.pet).indexOf(0);
    if (empty < 0) return this.tell("Pet không còn ô kỹ năng trống. Hãy mở thêm ô hoặc xóa một chiêu.");
    this.page = Math.floor(empty / ON_PAGE);
    this.press(empty + 1);
  }
  private press(place: number): void {
    this.place = this.place === place ? 0 : place;
    if (this.place) this.choose(); else this.explain(undefined);
    this.draw(this.pet);
  }
  draw(pet: Pet): void {
    if (idOf(pet) !== this.shown) [this.shown, this.place, this.page] = [idOf(pet), 0, 0];
    this.pet = pet;
    this.fill(pet).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async fill(pet: Pet): Promise<void> {
    const turn = ++this.turn;
    const places = skillPlaces(pet);
    const [rows, about] = await Promise.all([Promise.all(places.map((id) => (id > 0 ? skillRow(id) : undefined))), this.about(pet, places)]);
    if (turn !== this.turn) return;
    const heads = make("div", "tabs side", ...PAGES.map((name, index) => {
      const head = make("button", "", String(index + 1));
      Object.assign(head, { type: "button", title: name, ariaLabel: name, ariaPressed: String(index === this.page) });
      head.ariaSelected = String(index === this.page);
      head.addEventListener("click", () => { this.page = index; this.draw(this.pet); });
      return head;
    }));
    const first = this.page * ON_PAGE;
    const lines = places.slice(first, first + ON_PAGE).flatMap((id, row) => this.line(first + row + 1, id, rows[first + row], row));
    this.box.replaceChildren(at(heads, 1, 3), ...lines);
    if (this.place) this.explain(make("div", "choices-of", ...about), this.box.querySelector(`[data-place="${this.place}"]`));
  }
  private line(place: number, id: number, row: SkillRow | undefined, index: number): readonly HTMLElement[] {
    const [name, icon] = row ?? [id > 0 ? `Chiêu ${id}` : id === CLOSED ? "Chưa mở" : "", ""];
    const press = make("button", id > 0 ? "plate" : "plate empty", ...(icon ? [Object.assign(make("img"), { src: `/art/icons/${icon}`, alt: "", width: 32, height: 32 })] : [make("i", "slot")]), name);
    press.type = "button";
    press.ariaPressed = String(this.place === place);
    if (id === 0) press.ariaLabel = `Ô ${place} trống, bấm để học chiêu`;
    press.dataset.place = String(place);
    if (id > 0) hint(press, () => skillTip(id, true));
    const { choice } = this;
    if (choice) {
      press.classList.toggle("barred", id > 0 && choice.why(id) !== undefined);
      press.addEventListener("click", () => { if (id > 0) chooseIn(choice, id, this.tell); });
      return [at(press, 28, 2 + index * STEP, 152, 40)];
    }
    press.addEventListener("click", () => this.press(place));
    const small = (words: string, y: number): HTMLElement => { const deed = button(words, "plain", () => { if (this.place !== place) this.press(place); }); deed.classList.add("small"); return at(deed, 183, y, 41, 19); };
    const deeds = id > 0 ? [small("Xóa", 12 + index * STEP)] : id === CLOSED ? [small("Mở", 12 + index * STEP)] : [];
    return [at(press, 28, 2 + index * STEP, 152, 40), ...deeds];
  }
  private async about(pet: Pet, places: readonly number[]): Promise<readonly HTMLElement[]> {
    const { place } = this;
    const id = places[place - 1];
    if (id === undefined) return [];
    if (id > 0) return [await this.learned(pet, place, id)];
    return id === CLOSED ? [this.closed(pet, place)] : this.books(pet);
  }
  private async learned(pet: Pet, place: number, id: number): Promise<HTMLElement> {
    const [row, words] = await Promise.all([skillRow(id), petSkillWords(id)]);
    const clear = button("Xóa chiêu", "plain", () => {
      const word = secondPassword();
      askIn(box, "Xóa", [make("p", "", "Xóa hẳn chiêu này? Cần 1 Thuốc Tẩy Kỹ Năng Pet và mật khẩu cấp 2."), word], () => this.draw(this.pet),
        () => void attempt(this.session, this.tell, this.session.clearPetSkill(idOf(pet), place, word.value), "Chưa xóa được chiêu này."));
    });
    const bound = numberOf(pet, "binded") > 0;
    const box = make("section", "well about-item", make("h3", "", row?.[0] ?? `Chiêu ${id}`), make("p", "soft", row?.[2] === PASSIVE ? "Bị động, luôn có tác dụng" : `Chủ động · Cần ${number.format(row?.[4] ?? 0)} MP`),
      ...(words ? [make("p", "", words)] : []), make("div", "row", bound ? clear : make("p", "soft", "Khóa pet rồi mới xóa được chiêu.")));
    return box;
  }
  private closed(pet: Pet, place: number): HTMLElement {
    const cost = openingCost(pet, place);
    if (!cost) return make("p", "soft", "Ô này không mở được.");
    const [ticket, coin] = [numberOf(this.session.self, "goldBind"), numberOf(this.session.self, "gold")];
    return make("section", "well about-item", make("h3", "", "Ô chưa mở"), make("p", "", `Mở ô này tốn ${number.format(cost)} K.phiếu. Không đủ K.phiếu thì trừ Vcoin.`), make("p", "soft", `Bạn có ${number.format(ticket)} K.phiếu và ${number.format(coin)} Vcoin.`),
      make("div", "row", twice("Mở ô", `Trả ${number.format(cost)}?`, () => this.session.openPetSkill(idOf(pet), place), () => this.tell("Chưa mở được ô này. Hãy xem lại K.phiếu và Vcoin."))));
  }
  private async books(pet: Pet): Promise<readonly HTMLElement[]> {
    const { things } = this.session;
    const seen = await Promise.all([...lying(things, Places.bag).values(), ...lying(things, Places.pet).values()].filter(({ equipment }) => !equipment).map(see));
    const books = seen.filter(({ row }) => isPetBook(row));
    if (books.length === 0) return [make("p", "soft", "Ô trống. Trong túi không có sách kỹ năng pet.")];
    return books.map((one) => {
      const reason = whyNotRead(pet, one.row);
      return explain(one, reason ? make("p", "soft", reason) : twice("Học", "Dùng sách này?", () => this.session.readPetBook(idOf(pet), one.thing.id).then((name) => this.tell(name)), (error) => this.tell(wordsOf(error))));
    });
  }
}
