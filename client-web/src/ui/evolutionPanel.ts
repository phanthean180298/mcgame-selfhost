/** "Tiến Hóa": a pet and what it becomes, its talents before and after, and the pets that may evolve. The feathers and the contracts are pages of the same window. The places are those of the original. */
import "./evolutionPanel.css";
import { dict } from "../game/battle.ts";
import { numberOf } from "../game/hero.ts";
import { evolutionOf, evolve, evolvingPets, LEAST_LEVEL, TALENT_NAMES, type Evolution, type EvolutionData } from "../game/petEvolution.ts";
import { featheredPets } from "../game/petFeather.ts";
import { isLocked } from "../game/petTraining.ts";
import { idOf, looksOf, nameOf, type Pet } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, showBox, showRules } from "./ask.ts";
import { evolutionData, featherData } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { CONTRACT_RIGHT, ContractPage } from "./contractPage.ts";
import { line, link, press, tabsAt } from "./exact.ts";
import { FEATHER_RIGHT, FeatherPage } from "./featherPage.ts";
import { Figure } from "./figure.ts";
import { slot } from "./frame.ts";
import { Grid } from "./grid.ts";
import { ground } from "./ground.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { petItem } from "./petPick.ts";
import { tabRow } from "./tables.ts";
import { petTip } from "./tips.ts";

type Box = readonly [x: number, y: number, width: number, height: number];
interface Layout { readonly size: { readonly width: number; readonly height: number }; readonly view: Box; readonly aside: number; readonly talents: Box; readonly pets: Box }
const WIDE: Layout = { size: { width: 540, height: 445 }, view: [20, 70, 500, 180], aside: 120, talents: [20, 255, 230, 160], pets: [255, 255, 265, 160] };
/** On an upright phone everything stands below each other. */
const TALL: Layout = { size: { width: 330, height: 585 }, view: [14, 70, 302, 180], aside: 78, talents: [14, 255, 302, 150], pets: [14, 410, 302, 160] };
/** The two other pages have a left and a right half, which then stand below each other too. */
const TALL_HALVES = { width: 330, height: 780 };
const HALF_HEIGHT = 350;
const PAGES = ["Tiến hóa", "Vũ hóa", "Khế ước"] as const;
const [EVOLVE, FEATHER, CONTRACT] = [0, 1, 2];
const [ON_PAGE, PER_ROW] = [12, 6] as const;
const FIGURE = 124;
const EMPTY = "Không có pet tiến hóa hoặc đã tiến hóa\nHoàn thành Tiến Hóa, vào bảng [Vũ Hóa] để xem thêm";
/** The original says once that there is no pet to evolve, not at every opening. */
let isToldEmpty = false;

export class EvolutionPanel {
  private box: HTMLElement | undefined;
  private data: EvolutionData | undefined;
  private chosen = 0;
  private page = 0;
  private isBusy = false;
  private layout = WIDE;
  private tab = EVOLVE;
  private feathers: FeatherPage | undefined;
  private contracts: ContractPage | undefined;
  private guides: readonly string[] = [];
  private readonly before = new Figure(FIGURE, FIGURE);
  private readonly after = new Figure(FIGURE, FIGURE);
  private readonly parts = make("div", "evolve-parts");
  private readonly grid = new Grid("Tư chất", [0, 0, 204, 118], [["Tư Chất", 62], ["Trước T.Hóa", 71], ["Sau T.Hóa", 71]]);
  private readonly pages = pager((step) => { this.page += step; this.draw(); });
  private seen = "";
  private readonly draw = (): void => this.redraw();
  /** Life and mana change all the time, so only what stands here counts. */
  private readonly drawSelf = (): void => {
    const { level, npPnt, pmLevel, contractPet, activePetObject } = this.session.self;
    const now = JSON.stringify([level, npPnt, pmLevel, contractPet, activePetObject]);
    if (now === this.seen) return;
    this.seen = now;
    this.draw();
  };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.grid.element.classList.add("middle");
  }

  show(pet: number): void {
    this.chosen = pet;
    if (this.box) return this.close();
    void this.open().catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async open(): Promise<void> {
    const [data, more] = await Promise.all([evolutionData(), featherData()]);
    if (this.box) return;
    this.data = data;
    this.guides = more.guides;
    this.feathers ??= new FeatherPage(this.session, this.ui, this.tell, more);
    this.contracts ??= new ContractPage(this.session, this.ui, this.tell, more, () => this.box !== undefined && this.tab === CONTRACT);
    const feathered = featheredPets(this.session.pets);
    if (feathered.some((pet) => idOf(pet) === this.chosen)) this.feathers.choose(this.chosen);
    this.tab = feathered.length > 0 && evolvingPets(this.session.pets, dict(this.session.self.activePetObject), data).length === 0 ? FEATHER : EVOLVE;
    this.layout = innerWidth < innerHeight && innerWidth < WIDE.size.width ? TALL : WIDE;
    this.session.petsChanged.add(this.draw);
    this.session.thingsChanged.add(this.draw);
    this.session.selfChanged.add(this.drawSelf);
    this.build();
  }
  private build(): void {
    dropWindow(this.box);
    const tabs = tabRow("Tiến Hóa", PAGES.map((name, index) => ({ name, opens: () => this.turn(index) })), () => undefined);
    [...tabs.children].forEach((tab, index) => { tab.ariaSelected = String(index === this.tab); });
    const size = this.layout === TALL && this.tab !== EVOLVE ? TALL_HALVES : this.layout.size;
    const help = link(`Hướng dẫn ${PAGES[this.tab]!.toLowerCase()}`, [size.width - (this.layout === TALL ? 120 : 135), 42, 115, 18], () => { showRules(this.ui, this.guides[this.tab] ?? ""); }, { bold: false });
    this.box = originalWindow("Tiến Hóa", size, () => this.close(), tabsAt(tabs, 25, 41, [60, 60, 60]), ...(this.layout === TALL ? [] : [at(make("div", "well"), 10, 60, 520, 365)]), help, ...this.inside());
    this.box.classList.add("evolve-box", "framed");
    this.draw();
    showWindow(this.ui, this.box);
    if (this.tab !== EVOLVE || isToldEmpty || evolvingPets(this.session.pets, dict(this.session.self.activePetObject), this.data!).length > 0) return;
    isToldEmpty = true;
    showBox(this.ui, "Tiến Hóa", EMPTY, "Có");
  }
  private turn(tab: number): void {
    if (tab === this.tab) return;
    if (tab === FEATHER && featheredPets(this.session.pets).length === 0) return this.tell("Không có Pet Tiến Hóa!");
    this.tab = tab;
    this.build();
  }
  private inside(): readonly HTMLElement[] {
    if (this.tab !== EVOLVE) {
      const { left, right } = this.tab === FEATHER ? this.feathers! : this.contracts!;
      const [split, width] = this.tab === FEATHER ? FEATHER_RIGHT : CONTRACT_RIGHT;
      return this.layout === TALL ? [at(left, (TALL_HALVES.width - split) / 2 - 8, 0), at(right, (TALL_HALVES.width - width) / 2 - split, HALF_HEIGHT)] : [at(left, 0, 0), at(right, 0, 0)];
    }
    const { view: [x, y, width], aside } = this.layout;
    const middle = x + width / 2;
    const figures = [this.before, this.after].map(({ view }, index) => at(view, middle + (index ? aside : -aside) - FIGURE / 2, y + 40, FIGURE, FIGURE));
    return [at(make("div", "well"), ...this.layout.view), ...this.pictures(middle, y, aside), ...figures, this.parts];
  }
  close(): void {
    this.session.petsChanged.delete(this.draw);
    this.session.thingsChanged.delete(this.draw);
    this.session.selfChanged.delete(this.drawSelf);
    dropWindow(this.box);
    this.box = undefined;
  }
  private pictures(middle: number, y: number, aside: number): readonly HTMLElement[] {
    const [circle, arrow] = this.data!.pictures.map((path) => `/art/icons/${path}`);
    const picture = (src: string | undefined, x: number, top: number, width: number, height: number): HTMLElement => at(Object.assign(make("img"), { src: src ?? "", alt: "" }), Math.round(x - width / 2), top, width, height);
    return [picture(circle, middle - aside, y + 110, 144, 77), picture(circle, middle + aside, y + 110, 144, 77), picture(arrow, middle, y + 68, 33, 45)];
  }

  private redraw(): void {
    const { data, layout, session } = this;
    if (!data) return;
    if (this.tab === FEATHER) return this.feathers!.draw();
    if (this.tab === CONTRACT) return this.contracts!.draw();
    const all = evolvingPets(session.pets, dict(session.self.activePetObject), data);
    const pet = all.find((one) => idOf(one) === this.chosen) ?? all[0];
    const evolution = pet && evolutionOf(pet, data);
    this.chosen = pet ? idOf(pet) : 0;
    const colour = pet ? numberOf(pet, "colorCode") || numberOf(looksOf(pet), "colorCode") : 0;
    this.before.show(pet ? String(looksOf(pet).resCode ?? "") : "", colour);
    this.after.show(evolution?.looks.resCode ?? "", (pet && numberOf(pet, "colorCode")) || Number(evolution?.looks.colorCode) || 0);
    const [x, y, width, height] = layout.view;
    const middle = x + width / 2;
    const names = [pet ? nameOf(pet) : "Hình dạng trước", evolution?.looks.name ?? "Hình dạng sau"].map((name, index) => line(name, [middle + (index ? layout.aside : -layout.aside) - 75, y + 8, 150, 20], { align: "center" }));
    const go = press("Tiến Hóa", [middle - 32, y + height - 28, 65, 23], "plain", () => { if (pet && evolution) this.ask(pet, evolution); else this.tell("Không có Pet Tiến Hóa!"); });
    go.disabled = this.isBusy;
    this.parts.replaceChildren(...names, go, ...this.talents(evolution), ...this.list(all));
  }
  private talents(evolution: Evolution | undefined): readonly HTMLElement[] {
    const [x, y, width, height] = this.layout.talents;
    const told = (value: number | undefined): string => (value === undefined ? "" : String(value));
    this.grid.fill(evolution ? TALENT_NAMES.map((name, index) => ({ id: name, cells: [name, told(evolution.talents[index]?.[0]), told(evolution.talents[index]?.[1])] })) : []);
    return [at(make("div", "well"), x, y, width, height), at(this.grid.element, x + 13, y + 23, 204, 118), ...(evolution ? [] : [ground("talentLimit", [x + width / 2 - 75, y + height / 2 - 12, 150, 25])])];
  }
  private list(all: readonly Pet[]): readonly HTMLElement[] {
    const [x, y, width, height] = this.layout.pets;
    const pages = Math.max(1, Math.ceil(all.length / ON_PAGE));
    this.page = Math.min(Math.max(this.page, 0), pages - 1);
    this.pages.show(this.page, pages);
    const left = x + Math.round((width - 226) / 2) - 3;
    const places = Array.from({ length: ON_PAGE }, (_, index) => {
      const pet = all[this.page * ON_PAGE + index];
      const place = at(slot(pet && petItem(pet), () => { if (pet) { this.chosen = idOf(pet); this.draw(); } }), left + 38 * (index % PER_ROW), y + 41 + 40 * Math.floor(index / PER_ROW), 34, 34);
      if (!pet) return place;
      place.ariaPressed = String(idOf(pet) === this.chosen);
      hint(place, () => petTip(pet));
      return place;
    });
    return [at(make("div", "well"), x, y, width, height), line("Pet có thể Tiến Hóa", [x, y + 14, width, 20], { align: "center" }), ...places, at(this.pages.view, x + Math.round(width / 2) - 75, y + 124, 150, 23)];
  }

  private ask(pet: Pet, evolution: Evolution): void {
    if (!isLocked(pet)) return this.tell("Pet chưa khóa không thể Tiến Hóa, vui lòng chọn lại!");
    if (numberOf(this.session.self, "level") < LEAST_LEVEL) return this.tell(`Cần đạt cấp ${LEAST_LEVEL} mới có thể tiến hóa pet.`);
    askBox(this.ui, "Tiến Hóa", "Xác nhận Tiến Hóa?", () => {
      if (this.isBusy) return;
      this.isBusy = true;
      this.draw();
      void attempt(this.session, this.tell, evolve(this.session, pet, evolution).then(() => this.tell("Tiến Hóa thành công!")), "Chưa tiến hóa được pet này.").finally(() => { this.isBusy = false; this.draw(); });
    });
  }
}
