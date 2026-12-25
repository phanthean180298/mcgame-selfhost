/** "Tiến Hóa": a pet and what it becomes, its talents before and after, and the pets that may evolve. The places are those of the original window. */
import "./evolutionPanel.css";
import { dict } from "../game/battle.ts";
import { numberOf } from "../game/hero.ts";
import { evolutionOf, evolve, evolvingPets, LEAST_LEVEL, TALENT_NAMES, type Evolution, type EvolutionData } from "../game/petEvolution.ts";
import { isLocked } from "../game/petTraining.ts";
import { idOf, looksOf, nameOf, type Pet } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { evolutionData, number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { Figure } from "./figure.ts";
import { button, slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { petItem } from "./petPick.ts";
import { petTip } from "./tips.ts";

type Box = readonly [x: number, y: number, width: number, height: number];
interface Layout { readonly size: { readonly width: number; readonly height: number }; readonly view: Box; readonly aside: number; readonly talents: Box; readonly pets: Box }
const WIDE: Layout = { size: { width: 540, height: 445 }, view: [20, 48, 500, 205], aside: 120, talents: [20, 260, 230, 165], pets: [255, 260, 265, 165] };
/** On an upright phone everything stands below each other. */
const TALL: Layout = { size: { width: 330, height: 580 }, view: [14, 48, 302, 205], aside: 78, talents: [14, 259, 302, 150], pets: [14, 415, 302, 150] };
const ON_PAGE = 12;
const FIGURE = 124;

export class EvolutionPanel {
  private box: HTMLElement | undefined;
  private data: EvolutionData | undefined;
  private chosen = 0;
  private page = 0;
  private isBusy = false;
  private layout = WIDE;
  private readonly before = new Figure(FIGURE, FIGURE);
  private readonly after = new Figure(FIGURE, FIGURE);
  private readonly parts = make("div", "evolve-parts");
  private readonly pages = pager((step) => { this.page += step; this.draw(); });
  private readonly draw = (): void => this.redraw();

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  show(pet: number): void {
    this.chosen = pet;
    if (this.box) return this.close();
    void this.open().catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async open(): Promise<void> {
    this.data = await evolutionData();
    if (this.box) return;
    this.layout = innerWidth < innerHeight && innerWidth < WIDE.size.width ? TALL : WIDE;
    const { size, view: [x, y, width], aside } = this.layout;
    const middle = x + width / 2;
    const figures = [this.before, this.after].map(({ view }, index) => at(view, middle + (index ? aside : -aside) - FIGURE / 2, y + 40, FIGURE, FIGURE));
    this.box = originalWindow("Tiến Hóa", size, () => this.close(), at(make("div", "well"), ...this.layout.view), ...this.pictures(middle, y, aside), ...figures, this.parts);
    this.box.classList.add("evolve-box");
    this.session.petsChanged.add(this.draw);
    this.draw();
    showWindow(this.ui, this.box);
  }
  close(): void {
    this.session.petsChanged.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private pictures(middle: number, y: number, aside: number): readonly HTMLElement[] {
    const [circle, arrow] = this.data!.pictures.map((path) => `/art/icons/${path}`);
    const picture = (src: string | undefined, x: number, top: number, width: number, height: number): HTMLElement => at(Object.assign(make("img", "evolve-circle"), { src: src ?? "", alt: "" }), x - width / 2, top, width, height);
    return [picture(circle, middle - aside, y + 118, 130, 50), picture(circle, middle + aside, y + 118, 130, 50), picture(arrow, middle, y + 80, 44, 36)];
  }

  private redraw(): void {
    const { data, layout, session } = this;
    if (!data) return;
    const all = evolvingPets(session.pets, dict(session.self.activePetObject), data);
    const pet = all.find((one) => idOf(one) === this.chosen) ?? all[0];
    const evolution = pet && evolutionOf(pet, data);
    this.chosen = pet ? idOf(pet) : 0;
    const colour = pet ? numberOf(pet, "colorCode") || numberOf(looksOf(pet), "colorCode") : 0;
    this.before.show(pet ? String(looksOf(pet).resCode ?? "") : "", colour);
    this.after.show(evolution?.looks.resCode ?? "", (pet && numberOf(pet, "colorCode")) || Number(evolution?.looks.colorCode) || 0);
    const [x, y, width, height] = layout.view;
    const middle = x + width / 2;
    const names = [pet ? nameOf(pet) : "Hình dạng trước", evolution?.looks.name ?? "Hình dạng sau"].map((name, index) => at(make("p", "evolve-name", name), middle + (index ? layout.aside : -layout.aside) - 75, y + 8, 150));
    const press = button("Tiến Hóa", "pay", () => { if (pet && evolution) this.ask(pet, evolution); });
    press.disabled = !pet || this.isBusy;
    this.parts.replaceChildren(...names, at(press, middle - 33, y + height - 27, 66, 21), this.talents(evolution), ...this.list(all));
  }
  private talents(evolution: Evolution | undefined): HTMLElement {
    const rows = TALENT_NAMES.flatMap((name, index) => { const [before, after] = evolution?.talents[index] ?? []; return [make("span", "", name), make("span", "", before === undefined ? "" : number.format(before)), make("i", "", after === undefined ? "" : number.format(after))]; });
    const table = make("div", "well evolve-table", ...["Tư Chất", "Trước T.Hóa", "Sau T.Hóa"].map((name) => make("b", "", name)), ...rows);
    hint(table, () => "Tư chất cơ bản của pet, và tư chất cao nhất khi đã tiến hóa và vũ hóa đến cảnh giới cuối.");
    return at(table, ...this.layout.talents);
  }
  private list(all: readonly Pet[]): readonly HTMLElement[] {
    const [x, y, width, height] = this.layout.pets;
    const pages = Math.max(1, Math.ceil(all.length / ON_PAGE));
    this.page = Math.min(Math.max(this.page, 0), pages - 1);
    this.pages.show(this.page, pages);
    const places = Array.from({ length: ON_PAGE }, (_, index) => {
      const pet = all[this.page * ON_PAGE + index];
      const place = slot(pet && petItem(pet), () => { if (pet) { this.chosen = idOf(pet); this.draw(); } });
      if (!pet) return place;
      place.ariaPressed = String(idOf(pet) === this.chosen);
      hint(place, () => petTip(pet));
      return place;
    });
    const head = at(make("p", "evolve-name", "Pet có thể Tiến Hóa"), x, y + 10, width);
    if (all.length === 0) return [at(make("div", "well"), x, y, width, height), head, at(make("p", "evolve-empty soft", `Không có pet nào tiến hóa được. Pet phải được kích hoạt trong sổ pet, và nhân vật phải đạt cấp ${LEAST_LEVEL}.`), x + 14, y + 48, width - 28)];
    return [at(make("div", "well evolve-list", ...places), x, y, width, height), head, at(this.pages.view, x + width / 2 - 45, y + height - 30, 90)];
  }

  private ask(pet: Pet, evolution: Evolution): void {
    if (!isLocked(pet)) return this.tell("Pet chưa khóa không thể Tiến Hóa, vui lòng chọn lại!");
    if (numberOf(this.session.self, "level") < LEAST_LEVEL) return this.tell(`Cần đạt cấp ${LEAST_LEVEL} mới có thể tiến hóa pet.`);
    askBox(this.ui, "Tiến Hóa", `Xác nhận Tiến Hóa ${nameOf(pet)}?`, "Tiến Hóa", () => {
      if (this.isBusy) return;
      this.isBusy = true;
      this.draw();
      void attempt(this.session, this.tell, evolve(this.session, pet, evolution).then(() => this.tell("Tiến Hóa thành công!")), "Chưa tiến hóa được pet này.").finally(() => { this.isBusy = false; this.draw(); });
    });
  }
}
