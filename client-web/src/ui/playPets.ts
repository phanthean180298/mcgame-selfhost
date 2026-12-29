/** The page of the pets on sale in "Cách chơi", in the places of the original (GameIntroPanel, page 2). */
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { guides, number, skillRow, type PetOnSale } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, shown } from "./exact.ts";
import { Figure } from "./figure.ts";
import { hint } from "./hover.ts";
import resting from "./original/petrest.webp";
import { at } from "./original.ts";
import { elementWords, kindWords, markOf } from "./petSigns.ts";
import { talentStar } from "./talentStar.ts";
import { skillTip } from "./tips.ts";

const TALENTS = ["Lực", "Xảo", "Nhẫn", "Trí", "Thần"];
const SKILL_SPOTS = [[543, 280], [583, 280], [543, 320], [583, 320]] as const;
/** A new pet has a fifth more or less than what is written for its kind. */
const [LEAST, MOST] = [0.8, 1.2];
const TOO_YOUNG = "#ff0000";
const RANDOM = "Mua Thần thú có kỹ năng sẵn có thì kỹ năng nhận được là ngẫu nhiên";

export class PlayPets {
  private readonly figure = new Figure(200, 130);
  private readonly list = make("div", "scroll rim play-pets");
  private chosen: PetOnSale | undefined;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly show: (inside: readonly HTMLElement[]) => void) {}

  async draw(): Promise<void> {
    const { pets } = await guides();
    const pet = this.chosen ?? pets[0]!;
    const skills = await Promise.all(pet.skills.map(async (id) => ({ id, row: await skillRow(id) })));
    if (pet !== (this.chosen ?? pets[0])) return;
    this.figure.show(pet.look, pet.color);
    this.list.replaceChildren(...pets.map((one) => {
      const leaf = Object.assign(make("button", "play-pet", Object.assign(make("img"), { src: resting, alt: "" }), one.name), { type: "button" } as const);
      if (one === this.chosen) leaf.ariaCurrent = "true";
      leaf.addEventListener("click", () => { this.chosen = one; void this.draw().catch((error: unknown) => console.warn("A pet could not be shown.", error)); });
      return leaf;
    }));
    const isYoung = Number(this.session.self.level ?? 0) < pet.level;
    const talents = TALENTS.map((name, index) => { const own = pet.talents[index]!; return { name, own: Math.round(own * LEAST), grown: 0, more: 0, final: Math.round(own * MOST) }; });
    const range = ({ own, final }: (typeof talents)[number], index: number): HTMLElement => {
      const place = shown([216, 238 + 26 * index, 180, 22]);
      place.textContent = `Nhỏ nhất: ${own}  Lớn nhất: ${final}`;
      return place;
    };
    const slots = SKILL_SPOTS.map(([left, top], index) => {
      const skill = skills[index];
      const place = at(make("i", "slot", ...(skill?.row?.[1] ? [Object.assign(make("img"), { src: `/art/icons/${skill.row[1]}`, alt: skill.row[0] })] : [])), left, top, 34, 34);
      return skill ? hint(place, () => skillTip(skill.id, true)) : place;
    });
    this.show([at(this.list, 20, 75, 120, 345), at(make("i", "play-rule"), 146, 70, 1, 355), at(make("div", "well"), 155, 75, 241, 145), at(this.figure.view, 171, 83, 200, 130),
      at(markOf("petclass", pet.kind, kindWords(pet.rank, pet.kind)), 162, 81, 16, 16), at(markOf("element", pet.element, elementWords(pet.element)), 179, 81, 16, 16),
      line(`Cấp độ mang theo: ${pet.level}`, [262, 80, 130, 20], { align: "right", ...(isYoung ? { color: TOO_YOUNG } : {}) }),
      at(make("div", "well"), 410, 75, 220, 145), at(make("p", "scroll play-words", pet.info), 420, 85, 204, 125),
      ...talents.flatMap((talent, index) => [line(talent.name, [155, 240 + 26 * index, 60, 20]), range(talent, index)]), at(talentStar(talents), 405, 235, 140, 150),
      this.about(), ...slots, press("Nạp ngay", [408, 385, 75, 25], "main", () => this.buy(pet), 14)]);
  }
  private about(): HTMLElement {
    const words = hint(line("Kỹ năng sẵn có", [538, 252, 88, 20]), RANDOM);
    words.style.pointerEvents = "auto";
    return words;
  }
  private buy(pet: PetOnSale): void {
    askBox(this.ui, "Mua pet", `Xác định trả ${number.format(pet.gold)} vàng để mua ${pet.name}? (Chú ý: Khi mua thần thú có sẵn kỹ năng thì kỹ năng sẽ là ngẫu nhiên)`, () => void attempt(this.session, this.tell, this.session.unlock().then(() => this.session.buy(pet.good, 1, true)).then(() => this.tell(`Đã mua ${pet.name}, hãy xem trong túi.`)), "Chưa mua được pet này."));
  }
}
