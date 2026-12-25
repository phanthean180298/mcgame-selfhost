/** The skill places of a pet: open one with gold, read a book into an empty one, or clear one. */
import { isPetBook, openingCost, whyNotRead } from "../game/petCare.ts";
import { CLOSED, idOf, skillPlaces, type Pet } from "../game/pets.ts";
import { lying, Places } from "../game/items.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askIn, attempt, secondPassword } from "./ask.ts";
import { number, petSkillWords, skillRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button } from "./frame.ts";
import { explain, see } from "./itemView.ts";
import { twice } from "./twice.ts";

const PASSIVE = 2;

export class PetSkills {
  readonly box = make("div", "pet-learning");
  private place = 0;
  private shown = 0;
  private pressed = false;
  private turn = 0;
  private pet: Pet = {};
  constructor(private readonly session: Session, private readonly tell: (words: string) => void) {}

  draw(pet: Pet): void {
    if (idOf(pet) !== this.shown) [this.shown, this.place] = [idOf(pet), 0];
    this.pet = pet;
    this.fill(pet).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async fill(pet: Pet): Promise<void> {
    const turn = ++this.turn;
    const places = skillPlaces(pet);
    const [rows, about] = await Promise.all([Promise.all(places.map((id) => (id > 0 ? skillRow(id) : undefined))), this.about(pet, places)]);
    if (turn !== this.turn) return;
    this.box.replaceChildren(make("div", "pet-skills well", ...places.map((id, index) => {
      const [name, icon] = rows[index] ?? [id > 0 ? `Chiêu ${id}` : id === CLOSED ? "Chưa mở" : "Trống", ""];
      const press = make("button", id > 0 ? "" : "empty", ...(icon ? [Object.assign(make("img"), { src: `/art/icons/${icon}`, alt: "", width: 32, height: 32 })] : []), name);
      press.type = "button";
      press.ariaPressed = String(this.place === index + 1);
      press.addEventListener("click", () => { this.place = this.place === index + 1 ? 0 : index + 1; this.pressed = true; this.draw(this.pet); });
      return press;
    })), ...about);
    /** The answer to a press may lie below the edge. */
    if (this.pressed) about[0]?.scrollIntoView({ block: "nearest" });
    this.pressed = false;
  }
  private async about(pet: Pet, places: readonly number[]): Promise<readonly HTMLElement[]> {
    const { place } = this;
    const id = places[place - 1];
    if (id === undefined) return [make("p", "soft", "Bấm vào một ô để xem chiêu, mở ô hoặc học sách.")];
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
