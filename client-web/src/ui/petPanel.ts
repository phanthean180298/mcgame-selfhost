/** The pet window in the places of the original: all pets at the left, the numbers of the chosen one, its talents, skills and gear. */
import "./petPanel.css";
import { costOf, numberOf } from "../game/hero.ts";
import { growthRank, idOf, inOrder, isFighting, listedPets, looksOf, nameOf, numbersOf, PetState, talentsOf, whyNotFight, type Pet } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { GuardPanel } from "./guardPanel.ts";
import { petLevels } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { Figure } from "./figure.ts";
import { button, tabs } from "./frame.ts";
import type { FightChoice } from "./forFight.ts";
import { hint } from "./hover.ts";
import { petTip } from "./tips.ts";
import { at, dropWindow, originalWindow, pager, showWindow, tick, tipOf } from "./original.ts";
import { PetGear } from "./petGear.ts";
import { PetSkills } from "./petSkills.ts";
import { details, fightNumbers, line, nowAndMost, Points, type PointPlaces } from "./points.ts";
import { talentStar } from "./talentStar.ts";
import { EvolutionPanel } from "./evolutionPanel.ts";
import { PAGES, TrainPanel, type TrainPage } from "./trainPanel.ts";

import battle from "./original/petfight.webp";
import follow from "./original/petfollow.webp";
import rest from "./original/petrest.webp";
import star from "./original/star.webp";
import bound from "./original/bound.webp";

const LONGEST_NAME = 12;
/** Kinds of pets and their elements, in the order of the server. The original has no picture for a boss. */
const KINDS = ["Tất cả", "Hệ người", "Hệ dã thú", "Hệ thực vật", "Hệ máy", "Hệ ác ma", "Hệ rồng", "Hệ BOSS"] as const;
const MARKS = import.meta.glob<string>(["./original/petclass*.webp", "./original/element*.webp"], { eager: true, import: "default", query: "?url" });
const ON_PAGE = 10;
const [NAME, VALUE] = [10, 54];
const POINT_PLACES: PointPlaces = { name: NAME, value: [VALUE, 38], more: 93, add: 122, less: 143, rows: [9, 31, 53, 75, 97, 119], ten: [92, 120], give: [123, 119] };
const FIGHT_ROWS = [191, 213, 235, 257, 279, 301, 323, 345];
const TALENT_ROWS = [245, 266, 288, 310, 332];
const [STARS, SMALL] = [12, 19];
/** What the original does with a pet beside its talents, from top to bottom. */
const DEEDS = [["Nâng", 11], ["Hợp", 47], ["Tẩy", 82], ["Học", 117], ["Ảo hóa", 153], ["Tiến Hóa", 189]] as const;
const TRAINING: Readonly<Record<string, TrainPage>> = { "Nâng": "Cường Hóa", "Hợp": "Dung Hợp", "Tẩy": "Tẩy Luyện", "Ảo hóa": "Ảo Hóa" };
/** On an upright phone the list stands above the numbers, so the window is drawn larger. */
const [WIDE, TALL] = [{ width: 626, height: 488 }, { width: 474, height: 622 }];
/** Where the name, the field and its width stand for experience, life and loyalty. */
const TOP = [[154, 198, 145], [351, 388, 70], [464, 511, 54]] as const;
const TOP_UPRIGHT = [[154, 180, 124], [307, 340, 44], [387, 434, 33]] as const;
const isUpright = (): boolean => innerWidth < innerHeight && innerWidth < WIDE.width;
const mark = (src: string, title: string): HTMLElement => Object.assign(make("img", "mark"), { src, alt: title, title });
const ELEMENTS = ["", "Quang", "Ám", "Phong", "Lôi", "Thủy", "Hỏa"] as const;
const hundredths = (value: unknown): string => String(Math.round((Number(value ?? 0) || 0) * 100) / 100);

export class PetPanel {
  private box: HTMLElement | undefined;
  private readonly doll = make("div", "well pet-doll");
  private readonly figure = new Figure(130, 122);
  private readonly count = make("b", "field pet-count");
  private readonly kinds = Object.assign(make("select", "pet-kinds", ...KINDS.map((name, value) => Object.assign(make("option", "", name), { value: String(value) }))), { ariaLabel: "Lọc theo hệ" });
  private readonly byGrowth = tick("Sắp xếp pet", false, () => { this.byGrowth.ariaPressed = String(this.byGrowth.ariaPressed !== "true"); this.page = 0; this.redraw(false); });
  private readonly pages = pager((step) => { this.page += step; this.redraw(false); });
  private page = 0;
  private readonly list = make("nav", "well pet-list");
  private readonly top = make("div");
  private readonly deeds = make("div");
  private readonly numbers = make("div");
  private readonly talents = make("div", "pet-talents");
  private readonly rare = make("div");
  private readonly skills: PetSkills;
  private readonly gear: PetGear;
  private readonly points: Points;
  private readonly training: TrainPanel;
  private readonly evolution: EvolutionPanel;
  private readonly guards: GuardPanel;
  private chosen = 0;
  private upright = false;
  private choice: FightChoice<number> | undefined;
  private readonly draw = (): void => this.redraw(false);
  private readonly drawThings = (): void => { const pet = this.session.pets.get(this.chosen); if (pet && this.box) { this.gear.draw(pet); this.skills.draw(pet); } };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly openBag: (partner?: HTMLElement) => void, private readonly tell: (words: string) => void) {
    const explain = (words: HTMLElement | undefined, chosen?: Element | null): void => this.explain(words, chosen);
    this.skills = new PetSkills(session, explain, () => this.gear.forget(), tell);
    this.gear = new PetGear(session, explain, () => this.skills.forget(), tell);
    this.training = new TrainPanel(session, ui, tell);
    this.evolution = new EvolutionPanel(session, ui, tell);
    this.guards = new GuardPanel(session, ui, tell);
    this.list.ariaLabel = "Các pet";
    this.byGrowth.title = "Xếp theo phẩm chất";
    this.kinds.addEventListener("change", () => { this.page = 0; this.redraw(false); });
    this.points = new Points(POINT_PLACES, (draft) => session.givePetPoints(this.chosen, draft), tell);
  }

  /** The button "Luyện" of the right menu opens the training window without the window of the pets. */
  train(): void {
    if (this.training.isOpen) return this.training.close();
    const pet = this.session.pets.get(this.chosen) ?? inOrder(this.session.pets)[0];
    if (pet) this.training.show(PAGES[0], idOf(pet)); else this.tell("Bạn chưa có pet nào để luyện.");
  }
  toggle(): void {
    if (this.box) return this.close();
    const upright = isUpright();
    this.upright = upright;
    const numbers = make("div", "pet-page", this.numbers, this.points.box, at(this.rare, 170, 8, 280));
    const growth = make("div", "pet-page", this.talents, at(this.skills.box, 220, 8), at(this.gear.box, 226, 238, 224, 122), ...DEEDS.map(([name, y]) => this.deed(name, y)));
    const heads = tabs([{ name: "Thông tin", body: growth }, { name: "Thuộc tính pet", body: numbers }]).firstElementChild as HTMLElement;
    for (const head of heads.children) (head as HTMLElement).style.width = "100px";
    const well = make("div", "well", numbers, growth);
    const parts = upright
      ? [at(this.doll, 8, 41, 135, 173), at(this.kinds, 150, 90, 88, 20), at(this.byGrowth, 246, 93), at(this.count, 336, 91, 44, 18), at(this.pages.view, 384, 89, 82), at(this.list, 148, 114, 318, 100), at(this.top, -4, 0), at(this.deeds, -4, 0), at(heads, 18, 220), at(well, 8, 240, 458, 370)]
      : [at(this.doll, 10, 41, 135, 173), at(make("span", "name", "Lọc theo hệ"), 14, 220, 64, 18), at(this.kinds, 78, 218, 68, 20), at(this.byGrowth, 14, 241), at(this.count, 98, 239, 47, 18), at(this.list, 12, 260, 133, 194), at(this.pages.view, 13, 458, 131), at(this.top, 0, 0), at(this.deeds, 0, 0), at(heads, 167, 88), at(well, 157, 108, 458, 370)];
    this.box = originalWindow("Pet", upright ? TALL : WIDE, () => this.close(), ...parts);
    this.box.classList.add("pets-box");
    this.box.classList.toggle("upright", upright);
    this.box.classList.toggle("in-fight", this.choice !== undefined);
    this.skills.choice = this.choice;
    for (const part of [this.list, this.kinds, this.byGrowth, this.pages.view, this.top, this.deeds, this.points.box, this.gear.box, ...growth.querySelectorAll<HTMLElement>(".deed")]) part.inert = this.choice !== undefined;
    this.session.petsChanged.add(this.draw);
    this.session.thingsChanged.add(this.drawThings);
    this.redraw(true);
    showWindow(this.ui, this.box);
  }
  close(): void {
    this.session.petsChanged.delete(this.draw);
    this.session.thingsChanged.delete(this.drawThings);
    dropWindow(this.box);
    this.box = undefined;
    const { choice } = this;
    this.choice = undefined;
    choice?.away();
  }
  /** In a fight a press on a skill of the fighting pet chooses it for this turn. Everything else rests. */
  serveFight(choice: FightChoice<number>, pet: number): void {
    this.leaveFight();
    this.close();
    [this.choice, this.chosen] = [choice, pet];
    this.toggle();
  }
  leaveFight(): void {
    if (!this.choice) return;
    this.choice = undefined;
    this.close();
  }
  private explain(words: HTMLElement | undefined, chosen?: Element | null): void {
    if (this.box) tipOf(this.box, words, chosen, () => { this.explain(undefined); this.skills.forget(); this.gear.forget(); });
  }
  private deed(name: string, y: number): HTMLElement {
    const press = button(name, "plain", () => {
      const page = TRAINING[name];
      if (page) this.training.show(page, this.chosen); else if (name === "Học") this.skills.read(); else this.evolution.show(this.chosen);
    });
    press.classList.add("deed");
    return at(press, 164, y, 54);
  }

  private redraw(other: boolean): void {
    const all = inOrder(this.session.pets);
    const listed = listedPets(all, Number(this.kinds.value), this.byGrowth.ariaPressed === "true");
    const pages = Math.max(1, Math.ceil(listed.length / ON_PAGE));
    this.page = Math.min(Math.max(this.page, 0), pages - 1);
    const pet = all.find((one) => idOf(one) === this.chosen) ?? all[0];
    const fresh = other || (pet && idOf(pet)) !== this.chosen;
    this.chosen = pet ? idOf(pet) : 0;
    if (fresh) this.explain(undefined);
    const most = numberOf(this.session.self, "petMaxNum");
    this.count.textContent = `${all.length}${most ? `/${most}` : ""}`;
    const { scrollTop } = this.list;
    this.list.replaceChildren(...listed.slice(this.page * ON_PAGE, (this.page + 1) * ON_PAGE).map((one) => this.line(one)));
    this.pages.show(this.page, pages);
    this.list.scrollTop = scrollTop;
    this.box?.querySelectorAll<HTMLElement>(".pet-page").forEach((page) => { page.style.visibility = pet ? "" : "hidden"; });
    this.tellWho(pet);
    if (!pet) return;
    const about = numbersOf(pet);
    this.numbers.replaceChildren(...line("HP", nowAndMost(about, "currentHp", "finalHp"), [NAME, 145], [VALUE, 110]), ...line("MP", nowAndMost(about, "currentMp", "finalMp"), [NAME, 167], [VALUE, 110]), ...fightNumbers(about, NAME, FIGHT_ROWS, [VALUE, 65]));
    if (fresh) this.points.reset(about); else this.points.draw(about);
    this.rare.replaceChildren(details(about));
    this.tellTalents(about);
    this.drawThings();
  }
  private tellTalents(about: Pet): void {
    const stars = make("div", "pet-stars", ...Array.from({ length: STARS }, (_, index) => Object.assign(make("img", index < numberOf(about, "upgradeNum") ? "lit" : ""), { src: star, alt: "" })));
    stars.title = `Cấp độ cường hóa: ${numberOf(about, "upgradeNum")}`;
    const talents = talentsOf(about);
    this.talents.replaceChildren(at(stars, 34, 36, 110), at(talentStar(talents), 24, 52, 140, 150),
      ...line("Phẩm chất", `${hundredths(about.growRate)}  +  ${hundredths(about.growRateAdd)}`, [18, 223], [84, 134]),
      ...talents.flatMap(({ name, own, more, final }, index) => {
        const field = make("b", "field growth", make("span", "", String(own)), make("i", "", `+${more}`), make("em", "", `=> ${final}`));
        field.title = `Tư chất cơ bản ${own}, ảo hóa ${more}, tư chất cuối ${final}`;
        return [at(make("span", "name", name), 18, TALENT_ROWS[index]!, 64, 18), at(field, 84, TALENT_ROWS[index]!, 134, 18)];
      }));
  }
  private follows(pet: Pet): boolean { return numberOf(this.session.self, "showPetId") === idOf(pet); }
  private line(pet: Pet): HTMLElement {
    const one = make("button", "pet-line", mark(isFighting(pet) ? battle : this.follows(pet) ? follow : rest, isFighting(pet) ? "Đang đấu" : this.follows(pet) ? "Đang đi theo" : ""), make("b", "", nameOf(pet)));
    hint(one, () => petTip(pet));
    one.dataset.growth = String(growthRank(numberOf(pet, "growRate")));
    one.type = "button";
    one.ariaCurrent = String(idOf(pet) === this.chosen);
    one.addEventListener("click", () => { this.chosen = idOf(pet); this.redraw(true); });
    return one;
  }

  /** The figure with its two buttons, and the line with the experience and the buttons at the top. */
  private tellWho(pet: Pet | undefined): void {
    this.top.replaceChildren();
    this.deeds.replaceChildren();
    if (!pet) { this.doll.replaceChildren(make("strong", "", "Chưa có pet")); return; }
    const level = numberOf(pet, "level");
    const locked = numberOf(pet, "binded") > 0;
    this.figure.show(String(looksOf(pet).resCode ?? ""), numberOf(pet, "colorCode") || numberOf(looksOf(pet), "colorCode"));
    const guard = button("Hộ Vệ", "pay", () => this.guards.toggle());
    const [kind, element] = [numberOf(looksOf(pet), "classId"), numberOf(pet, "element")];
    const signs = [[MARKS[`./original/petclass${kind}.webp`], KINDS[kind] ?? ""], [locked ? bound : undefined, "Đã khóa"], [MARKS[`./original/element${element}.webp`], ELEMENTS[element] ?? ""]] as const;
    const marks = signs.flatMap(([src, title], index) => (src ? [at(mark(src, title), 7 + index * 17, 6, 16, 16)] : []));
    this.doll.replaceChildren(...marks, at(make("small", "", `Cấp: ${level}`), 64, 5, 64), at(this.figure.view, 2, 22), this.small(this.state(pet, locked), 10, 146, 52), this.small(guard, 68, 146, 57));
    const about = numbersOf(pet);
    const [exp, life, close] = this.upright ? TOP_UPRIGHT : TOP;
    this.top.replaceChildren(...line("Exp", "", [exp[0], 44], [exp[1], exp[2]]), ...line("Mệnh", String(numberOf(about, "life")), [life[0], 44], [life[1], life[2]]), ...line("Tr.thành", String(numberOf(about, "close")), [close[0], 44], [close[1], close[2]]));
    const shown = this.top.children[1] as HTMLElement;
    /** The experience is counted from the very first level, the original shows only that of this level. */
    petLevels().then((all) => {
      const cost = costOf(all, level);
      shown.textContent = cost ? `${Math.max(0, numberOf(pet, "exp") - (level > 0 ? all[level - 1]! : 0))}/${cost}` : "Cấp cao nhất";
    }).catch((error: unknown) => { shown.textContent = wordsOf(error); });
    this.tellDeeds(pet, locked);
  }
  private small(press: HTMLElement, x: number, y: number, width: number): HTMLElement {
    press.classList.add("small");
    return at(press, x, y, width, SMALL);
  }
  private readonly failed = (error: unknown): void => this.tell(wordsOf(error));
  private state(pet: Pet, locked: boolean): HTMLElement {
    if (isFighting(pet)) return button("Nghỉ", "pay", () => void this.session.setPetState(idOf(pet), PetState.rest).catch(this.failed));
    const fight = (): Promise<unknown> => this.fight(pet);
    return locked ? button("Đấu", "pay", () => void fight().catch(this.failed)) : button("Đấu", "pay", () => this.ask("Pet này sẽ bị khóa, xác nhận cho tham chiến?", "Cho đấu", fight));
  }
  private tellDeeds(pet: Pet, locked: boolean): void {
    const [id, name] = [idOf(pet), nameOf(pet)];
    const missing = (words: string, title: string): HTMLElement => { const press = button(words, "pay", () => this.tell(`${title} chưa có trong bản mới.`)); press.title = title; return press; };
    const free = button("Thả", "pay", () => (isFighting(pet) ? this.tell("Hãy cho pet nghỉ trước khi thả.")
      : this.ask(`Xác nhận phóng sinh ${name}? Pet này sẽ mất hẳn.`, "Phóng sinh", () => this.session.freePet(id).then(() => this.tell(`Đã phóng sinh ${name}.`)))));
    free.title = "Phóng sinh";
    const on = this.follows(pet);
    const shown = button(on ? "Ẩn" : "Hiển", "pay", () => { shown.disabled = true; this.session.followPet(on ? 0 : id).catch(this.failed).finally(() => { shown.disabled = false; }); });
    shown.title = on ? "Thôi cho pet đi theo" : "Cho pet đi theo";
    const lock = button("Khóa", "pay", () => this.ask(`Xác nhận khóa ${name}?`, "Khóa", () => this.session.lockPet(id)));
    const all = [missing("M.Hồn", "Ma Hồn"), button("Tên", "pay", () => this.askName(pet)), free, button("Túi", "pay", () => this.openBag(this.box)), shown, ...(locked ? [] : [lock])];
    this.deeds.replaceChildren(...all.map((press, index) => this.small(press, 154 + index * (this.upright ? 53 : 70), 65, 50)));
  }
  /** Asks beside the window before something that cannot be taken back. */
  private ask(question: string, yes: string, act: () => Promise<unknown>): void {
    const done = button(yes, "main", () => { done.disabled = true; act().then(() => this.explain(undefined)).catch((error: unknown) => { done.disabled = false; this.failed(error); }); });
    this.explain(make("div", "ask", make("p", "", question), make("div", "row", button("Thôi", "plain", () => this.explain(undefined)), done)));
  }
  private askName(pet: Pet): void {
    const word = Object.assign(make("input"), { value: nameOf(pet), maxLength: LONGEST_NAME, required: true, ariaLabel: "Tên mới" });
    const form = make("form", "ask", make("p", "", "Tên mới của pet:"), word, make("div", "row", button("Thôi", "plain", () => this.explain(undefined)), Object.assign(button("Đổi", "main", () => undefined), { type: "submit" })));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const name = word.value.trim();
      if (!name || name === nameOf(pet)) return this.explain(undefined);
      form.inert = true;
      this.session.renamePet(idOf(pet), name).then(() => this.explain(undefined)).catch((error: unknown) => { form.inert = false; this.failed(error); });
    });
    this.explain(form);
    word.focus();
    word.select();
  }
  private async fight(pet: Pet): Promise<void> {
    const reason = whyNotFight(pet, numberOf(this.session.self, "level"));
    if (reason) throw new Error(reason);
    await this.session.setPetState(idOf(pet), PetState.fight);
  }
}
