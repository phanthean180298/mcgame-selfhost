/** The pet window: all pets, the numbers of the chosen one, and what can be done with it. */
import "./petPanel.css";
import { costOf, numberOf } from "../game/hero.ts";
import { idOf, inOrder, isFighting, looksOf, numbersOf, PetState, type Pet } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { portraitOf } from "../world/look.ts";
import { number, petLevels } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button, panel, tabs } from "./frame.ts";
import { PetGear } from "./petGear.ts";
import { PetSkills } from "./petSkills.ts";
import { fightNumbers, numbersPart, Points } from "./points.ts";
import { twice } from "./twice.ts";

const TALENTS = [["Strength", "Lực"], ["Agility", "Xảo"], ["Stamina", "Nhẫn"], ["Intelligence", "Trí"], ["Energy", "Thần"]] as const;
/** The original lets a pet be at most this much above its owner. */
const LEVELS_ABOVE = 5;
const LONGEST_NAME = 12;
const nameOf = (pet: Pet): string => String(pet.petName ?? looksOf(pet).name ?? "Pet");
const face = (pet: Pet, size: number): HTMLElement => Object.assign(make("img"), { src: portraitOf(String(looksOf(pet).iconCode ?? "")) ?? "", alt: "", width: size, height: size });

export class PetPanel {
  private box: HTMLElement | undefined;
  private readonly list = make("nav", "pet-list");
  private readonly who = make("div", "pet-who");
  private readonly numbers = make("div", "numbers");
  private readonly talents = make("div", "numbers");
  private readonly skills: PetSkills;
  private readonly gear: PetGear;
  private readonly deeds = make("div", "row");
  private readonly side = make("div", "pet-about");
  private readonly points: Points;
  private chosen = 0;
  private naming = false;
  private readonly draw = (): void => this.redraw(false);

  private readonly drawThings = (): void => { const pet = this.session.pets.get(this.chosen); if (pet) { this.gear.draw(pet); this.skills.draw(pet); } };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.skills = new PetSkills(session, tell);
    this.gear = new PetGear(session, tell);
    this.list.ariaLabel = "Các pet";
    this.points = new Points((draft) => session.givePetPoints(this.chosen, draft), tell);
  }

  toggle(): void {
    if (this.box) return this.close();
    const numbers = make("div", "pet-numbers", this.numbers, this.points.box);
    this.points.box.classList.add("numbers");
    this.side.replaceChildren(this.who, tabs([{ name: "Thuộc tính", body: numbers }, { name: "Tư chất", body: this.talents }, { name: "Kỹ năng", body: this.skills.box }, { name: "Trang bị", body: this.gear.box }]), this.deeds);
    this.box = panel("Pet", () => this.close(), make("div", "pet-body", this.list, this.side));
    this.box.classList.add("pets", "window");
    this.ui.append(this.box);
    this.session.petsChanged.add(this.draw);
    this.session.thingsChanged.add(this.drawThings);
    this.redraw(true);
    this.box.querySelector<HTMLElement>(".close")!.focus({ preventScroll: true });
  }
  close(): void {
    this.session.petsChanged.delete(this.draw);
    this.session.thingsChanged.delete(this.drawThings);
    this.box?.remove();
    this.box = undefined;
  }

  private redraw(other: boolean): void {
    const all = inOrder(this.session.pets);
    const pet = all.find((one) => idOf(one) === this.chosen) ?? all[0];
    const fresh = other || (pet && idOf(pet)) !== this.chosen;
    this.chosen = pet ? idOf(pet) : 0;
    const most = numberOf(this.session.self, "petMaxNum");
    this.list.replaceChildren(make("p", "soft", `Đang có ${all.length}${most ? ` / ${most}` : ""} pet`), ...all.map((one) => this.line(one)));
    this.side.hidden = !pet;
    if (!pet) return;
    if (fresh) this.naming = false;
    const about = numbersOf(pet);
    if (!this.naming) this.tellWho(pet);
    this.numbers.replaceChildren(fightNumbers(about));
    if (fresh) this.points.reset(about); else this.points.draw(about);
    this.talents.replaceChildren(numbersPart("Tư chất", TALENTS.map(([key, name]) => [name, this.talent(about, key)])),
      numbersPart("Khác", [["Hệ số tăng trưởng", String(Math.round(Number(about.growRate ?? 0) * 100) / 100)], ["Cường hóa", `+${numberOf(about, "upgradeNum")}`], ["Tuổi thọ", number.format(numberOf(about, "life"))], ["Thân mật", number.format(numberOf(about, "close"))]]));
    this.drawThings();
    this.tellDeeds(pet);
  }
  private talent(about: Pet, key: string): string {
    const more = numberOf(about, `apt${key}Ex`);
    return `${number.format(numberOf(about, `apt${key}`) + numberOf(about, `apt${key}Evolution`))}${more > 0 ? ` +${number.format(more)}` : ""}`;
  }
  private line(pet: Pet): HTMLElement {
    const line = make("button", "pet-line", face(pet, 40), make("span", "", make("b", "", nameOf(pet)), make("small", "", `Cấp ${numberOf(pet, "level")}${isFighting(pet) ? " · Đang đấu" : ""}`)));
    line.type = "button";
    line.ariaCurrent = String(idOf(pet) === this.chosen);
    line.addEventListener("click", () => { this.chosen = idOf(pet); this.redraw(true); });
    return line;
  }
  private tellWho(pet: Pet): void {
    const level = numberOf(pet, "level");
    const exp = make("p", "soft");
    const rename = button("Đổi tên", "plain", () => this.askName(pet));
    this.who.replaceChildren(face(pet, 60), make("div", "", make("h3", "", nameOf(pet)), make("p", "", `Cấp ${level} · ${numberOf(pet, "binded") > 0 ? "Đã khóa" : "Chưa khóa"}`), exp), rename);
    /** The experience is counted from the very first level, the original shows only that of this level. */
    petLevels().then((all) => {
      const cost = costOf(all, level);
      exp.textContent = cost ? `Kinh nghiệm: ${number.format(Math.max(0, numberOf(pet, "exp") - (level > 0 ? all[level - 1]! : 0)))} / ${number.format(cost)}` : "Đã đạt cấp cao nhất";
    }).catch((error: unknown) => { exp.textContent = wordsOf(error); });
  }
  private askName(pet: Pet): void {
    this.naming = true;
    const word = Object.assign(make("input", "field"), { value: nameOf(pet), maxLength: LONGEST_NAME, ariaLabel: "Tên mới" });
    const back = (): void => { this.naming = false; this.draw(); };
    const form = make("form", "row", word, Object.assign(button("Đổi", "main", () => undefined), { type: "submit" }), button("Thôi", "plain", back));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const name = word.value.trim();
      if (!name || name === nameOf(pet)) return back();
      form.inert = true;
      this.session.renamePet(idOf(pet), name).then(back).catch((error: unknown) => { form.inert = false; this.tell(wordsOf(error)); });
    });
    this.who.replaceChildren(face(pet, 60), form);
    word.focus();
    word.select();
  }
  private tellDeeds(pet: Pet): void {
    const [id, name] = [idOf(pet), nameOf(pet)];
    const failed = (error: unknown): void => this.tell(wordsOf(error));
    const locked = numberOf(pet, "binded") > 0;
    const fight = (): Promise<unknown> => this.fight(pet);
    const turnOut = isFighting(pet) ? button("Cho nghỉ", "main", () => void this.session.setPetState(id, PetState.rest).catch(failed))
      : locked ? button("Cho đấu", "main", () => void fight().catch(failed)) : twice("Cho đấu", "Đấu sẽ khóa pet?", fight, failed);
    turnOut.classList.add("main");
    this.deeds.replaceChildren(turnOut, ...(locked ? [] : [twice("Khóa", "Khóa thật?", () => this.session.lockPet(id), failed)]),
      ...(isFighting(pet) ? [] : [twice("Phóng sinh", "Mất hẳn pet này?", () => this.session.freePet(id).then(() => this.tell(`Đã phóng sinh ${name}.`)), failed)]));
  }
  /** The same two rules as in the original, so the player hears the reason at once. */
  private async fight(pet: Pet): Promise<void> {
    const [mine, needed] = [numberOf(this.session.self, "level"), numberOf(looksOf(pet), "useLv")];
    if (needed > mine) throw new Error(`Bạn cần đạt cấp ${needed} để cho pet này đấu.`);
    if (numberOf(pet, "level") - LEVELS_ABOVE > mine) throw new Error(`Pet cao hơn bạn quá ${LEVELS_ABOVE} cấp nên chưa đấu được.`);
    await this.session.setPetState(idOf(pet), PetState.fight);
  }
}
