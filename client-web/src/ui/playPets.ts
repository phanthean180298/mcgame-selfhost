/** The page of the pets on sale in "Cách chơi", in the places of the original (GameIntroPanel, page 2). */
import type { Session } from "../game/session.ts";
import type { PetOnSale } from "./data.ts";
import { askBox, attempt } from "./ask.ts";
import { guides, number, skillRow, tipNames } from "./data.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { Figure } from "./figure.ts";
import { hint } from "./hover.ts";
import { at } from "./original.ts";
import { talentPentagon } from "./talentStar.ts";

const TALENTS = ["Lực", "Xảo", "Nhẫn", "Trí", "Thần"];
const SKILL_SPOTS = [[543, 280], [583, 280], [543, 320], [583, 320]] as const;
/** A new pet has a fifth more or less than what is written for its kind. */
const [LEAST, MOST] = [0.8, 1.2];

export class PlayPets {
  private readonly figure = new Figure(200, 130);
  private chosen: PetOnSale | undefined;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly show: (inside: readonly HTMLElement[]) => void) {}

  async draw(): Promise<void> {
    const [{ pets }, names] = await Promise.all([guides(), tipNames()]);
    const pet = (this.chosen ??= pets[0]!);
    const skills = await Promise.all(pet.skills.map(skillRow));
    if (pet !== this.chosen) return;
    this.figure.show(pet.look, pet.color);
    const list = make("div", "scroll play-pets", ...pets.map((one) => {
      const leaf = Object.assign(make("button", "leaf", one.name), { type: "button" });
      if (one === pet) leaf.ariaCurrent = "true";
      leaf.addEventListener("click", () => { this.chosen = one; void this.draw().catch((error: unknown) => console.warn("A pet could not be shown.", error)); });
      return leaf;
    }));
    const element = line(names.elements[pet.element] ?? "", [162, 98, 60, 18]);
    element.style.color = names.elementColors[pet.element] ?? "";
    const isYoung = Number(this.session.self.level ?? 0) < pet.level;
    this.show([at(make("div", "well"), 10, 65, 630, 365), at(list, 20, 75, 120, 345), at(make("i", "play-rule"), 146, 70, 1, 355), at(make("div", "well"), 155, 75, 241, 145), at(this.figure.view, 176, 84, 200, 130),
      line(names.petClasses[pet.kind] ?? "", [162, 80, 100, 18]), element, line(`Cấp độ mang theo: ${pet.level}`, [262, 80, 128, 18], { align: "right", color: isYoung ? "#ff9d86" : "#7dff7a" }),
      at(make("div", "well"), 410, 75, 220, 145), at(make("p", "scroll play-words", pet.info), 418, 83, 204, 129),
      ...TALENTS.flatMap((name, index) => { const own = pet.talents[index]!; return [line(name, [155, 240 + 26 * index, 58, 20], { align: "center" }), line(`Nhỏ nhất: ${Math.round(own * LEAST)}  Lớn nhất: ${Math.round(own * MOST)}`, [216, 239 + 26 * index, 180, 22], { align: "center" })]; }),
      at(talentPentagon(TALENTS.map((name, index) => ({ name, own: pet.talents[index]!, grown: 0, more: 0, final: pet.talents[index]! }))), 415, 247, 111, 111),
      line("Kỹ năng sẵn có", [534, 253, 96, 20], { align: "center" }), ...SKILL_SPOTS.map(([left, top], index) => {
        const skill = skills[index];
        const place = at(make("i", "slot", ...(skill?.[1] ? [Object.assign(make("img"), { src: `/art/icons/${skill[1]}`, alt: skill[0] })] : [])), left, top, 34, 34);
        return skill ? hint(place, skill[0]) : place;
      }), press(`Mua ${number.format(pet.gold)} vàng`, [420, 385, 100, 25], "main", () => this.buy(pet))]);
  }
  private buy(pet: PetOnSale): void {
    askBox(this.ui, "Mua pet", `Xác định trả ${number.format(pet.gold)} vàng để mua ${pet.name}? (Chú ý: Khi mua thần thú có sẵn kỹ năng thì kỹ năng sẽ là ngẫu nhiên)`, "Đồng ý", () => void attempt(this.session, this.tell, this.session.buy(pet.good, 1, true).then(() => this.tell(`Đã mua ${pet.name}, hãy xem trong túi.`)), "Chưa mua được pet này."));
  }
}
