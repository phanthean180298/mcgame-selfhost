/** The pet window in the places of the original: all pets at the left, the numbers of the chosen one, its talents, skills and gear. */
import "./petPanel.css";
import { costOf, numberOf } from "../game/hero.ts";
import { ringsOf } from "../game/petSoul.ts";
import { idOf, inOrder, isFighting, listedPets, looksOf, nameOf, numbersOf, PetState, shownRank, whyNotFight, type Pet } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { GuardPanel } from "./guardPanel.ts";
import { askBox, askPassword, askWord, attempt, nameInput } from "./ask.ts";
import { petLevels } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { Figure } from "./figure.ts";
import { fill, line as words, press, tabsAt } from "./exact.ts";
import { button, tabs } from "./frame.ts";
import { hint } from "./hover.ts";
import { elementWords, kindWords } from "./petSigns.ts";
import { PET_DETAILS } from "./detailRows.ts";
import { petTalents } from "./petTalents.ts";
import { petTip } from "./tips.ts";
import { at, dropWindow, originalWindow, pager, showWindow, tick } from "./original.ts";
import { PetGear } from "./petGear.ts";
import { PetSkills } from "./petSkills.ts";
import { details, fightNumbers, line, nowAndMost, Points, type PointPlaces } from "./points.ts";
import { soulWindows } from "./soulWindows.ts";
import { EvolutionPanel } from "./evolutionPanel.ts";
import { PAGES, type TrainPage } from "../game/trainPlaces.ts";
import { TrainPanel } from "./trainPanel.ts";

import battle from "./original/petfight.webp";
import follow from "./original/petfollow.webp";
import rest from "./original/petrest.webp";
import bound from "./original/bound.webp";
import unbound from "./original/unbound.webp";

const LONGEST_NAME = 12;
/** Kinds of pets and their elements, in the order of the server. The original has no picture for a boss. */
const KINDS = ["Tất cả", "Hệ người", "Hệ dã thú", "Hệ thực vật", "Hệ máy", "Hệ ác ma", "Hệ rồng", "Hệ BOSS"] as const;
const MARKS = import.meta.glob<string>(["./original/petclass*.webp", "./original/element*.webp"], { eager: true, import: "default", query: "?url" });
const ON_PAGE = 10;
const [NAME, VALUE] = [10, 54];
const POINT_PLACES: PointPlaces = { name: NAME, value: [VALUE, 35], more: [91, 30], inField: true, add: 125, less: 145, rows: [9, 31, 53, 75, 97, 119], ten: [91, 120], give: [124, 121] };
const FIGHT_ROWS = [191, 213, 235, 257, 279, 301, 323, 345];
const SMALL = 19;
const FOLLOWING = "Khi bạn sử dụng Sách Triệu Hồi, thần thú đã khóa của bạn (phẩm chất tím hoặc cam) sẽ được triệu hồi ra và đi sau nhân vật của bạn!";
/** Pets above this growth are given up only with the second password. */
const PRECIOUS = 1.3;
const SECOND = "Mã bảo vệ (Mặc định: 123456)";
/** What the original does with a pet beside its talents, from top to bottom. */
const DEEDS = [["Nâng", 166, 11], ["Hợp", 167, 48], ["Tẩy", 167, 82], ["Học", 166, 116], ["Ảo hóa", 167, 153], ["Tiến Hóa", 167, 189]] as const;
const TRAINING: Readonly<Record<string, TrainPage>> = { "Nâng": "Cường Hóa", "Hợp": "Dung Hợp", "Tẩy": "Tẩy Luyện", "Học": "Kỹ Năng", "Ảo hóa": "Ảo Hóa" };
/** On an upright phone the list stands above the numbers, so the window is drawn larger. */
const [WIDE, TALL] = [{ width: 626, height: 488 }, { width: 474, height: 622 }];
/** Where the name, the field and its width stand for experience, life and loyalty. */
const TOP = [[154, 198, 145], [351, 395, 97], [498, 572, 41]] as const;
const TOP_UPRIGHT = [[154, 180, 124], [307, 340, 44], [387, 434, 33]] as const;
/** The five buttons below. */
const TOP_DEEDS = [155, 240, 325, 407, 484] as const;
const isUpright = (): boolean => innerWidth < innerHeight && innerWidth < WIDE.width;
const mark = (src: string, title: string): HTMLElement => Object.assign(make("img", "mark"), { src, alt: title, title });

export class PetPanel {
  private box: HTMLElement | undefined;
  private readonly doll = make("div", "well pet-doll");
  private readonly figure = new Figure(130, 122);
  private readonly count = make("b", "field pet-count");
  private readonly kinds = Object.assign(make("select", "", ...KINDS.map((name, value) => Object.assign(make("option", "", name), { value: String(value) }))), { ariaLabel: "Lọc theo hệ", title: "Sắp xếp theo hệ" });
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
  private readonly draw = (): void => this.redraw(false);
  private readonly drawThings = (): void => { const pet = this.session.pets.get(this.chosen); if (pet && this.box) { this.gear.draw(pet); this.skills.draw(pet); } };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly openBag: (partner: HTMLElement | undefined, pet: number) => void, private readonly tell: (words: string) => void) {
    this.skills = new PetSkills(session, ui, tell);
    this.gear = new PetGear(session, tell);
    this.training = new TrainPanel(session, ui, tell);
    this.evolution = new EvolutionPanel(session, ui, tell);
    this.guards = new GuardPanel(session, ui, tell);
    this.list.ariaLabel = "Các pet";
    this.byGrowth.title = "Sắp xếp theo tên pet hoặc Sắp xếp theo phẩm chất";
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
    const numbers = make("div", "pet-page", this.numbers, this.points.box, at(this.rare, 171, 7, 280));
    const growth = make("div", "pet-page", this.talents, at(this.skills.box, 224, 12), at(this.gear.box, 226, 232, 222, 118), ...DEEDS.map(([name, x, y]) => this.deed(name, x, y)));
    const heads = tabs([{ name: "Thông tin", body: growth }, { name: "Thuộc tính pet", body: numbers }]).firstElementChild as HTMLElement;
    const well = make("div", "well", numbers, growth);
    const parts = upright
      ? [at(this.doll, 8, 41, 135, 173), at(this.kinds, 150, 90, 88, 20), at(this.byGrowth, 246, 93), at(this.count, 336, 91, 44, 18), at(this.pages.view, 384, 89, 82), at(this.list, 148, 114, 318, 100), at(this.top, -4, 0), at(this.deeds, -4, 0), tabsAt(heads, 18, 220, [100, 100]), at(well, 8, 240, 458, 370)]
      : [at(this.doll, 10, 41, 135, 173), words("Lọc theo hệ", [15, 218, 62, 18], { size: 10 }), at(this.kinds, 77, 214, 67, 22), at(this.byGrowth, 15, 239), at(this.count, 92, 237, 51, 18), at(this.list, 16, 258, 128, 202), at(this.pages.view, 17, 460, 126, 23), at(this.top, 0, 0), at(this.deeds, 0, 0), tabsAt(heads, 167, 87, [100, 100]), at(well, 157, 106, 458, 370)];
    this.box = originalWindow("Pet", upright ? TALL : WIDE, () => this.close(), ...parts);
    this.box.classList.add("pets-box");
    this.box.classList.toggle("upright", upright);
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
  }
  private deed(name: string, x: number, y: number): HTMLElement {
    return press(name, [x, y, 51, 23], "plain", () => {
      const page = TRAINING[name];
      if (page) this.training.show(page, this.chosen); else this.evolution.show(this.chosen);
    });
  }

  private redraw(other: boolean): void {
    const all = inOrder(this.session.pets);
    const listed = listedPets(all, Number(this.kinds.value), this.byGrowth.ariaPressed === "true");
    const pages = Math.max(1, Math.ceil(listed.length / ON_PAGE));
    this.page = Math.min(Math.max(this.page, 0), pages - 1);
    const pet = all.find((one) => idOf(one) === this.chosen) ?? all[0];
    const fresh = other || (pet && idOf(pet)) !== this.chosen;
    this.chosen = pet ? idOf(pet) : 0;
    const most = numberOf(this.session.self, "petMaxNum");
    this.count.textContent = `${listed.length}${most ? `/${most}` : ""}`;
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
    this.rare.replaceChildren(details(about, PET_DETAILS, 24));
    this.talents.replaceChildren(...petTalents(about));
    this.drawThings();
  }
  private follows(pet: Pet): boolean { return numberOf(this.session.self, "showPetId") === idOf(pet); }
  private line(pet: Pet): HTMLElement {
    const one = make("button", "pet-line", mark(isFighting(pet) ? battle : this.follows(pet) ? follow : rest, isFighting(pet) ? "Đang đấu" : this.follows(pet) ? "Đang đi theo" : ""), make("b", "", nameOf(pet)));
    hint(one, () => petTip(pet));
    one.dataset.growth = String(shownRank(pet));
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
    const [looks, element] = [looksOf(pet), numberOf(pet, "element")];
    const kind = numberOf(looks, "classId");
    const lock = Object.assign(make("button", "pet-lock", mark(locked ? bound : unbound, locked ? "Đã khóa" : "Chưa khóa, nhấp chọn icon để khóa pet")), { type: "button", disabled: locked });
    lock.addEventListener("click", () => this.ask(`Xác nhận khóa ${nameOf(pet)}?`, "Đồng ý", () => this.session.lockPet(idOf(pet))));
    const sign = (src: string | undefined, told: string): HTMLElement => (src ? mark(src, told) : make("i"));
    const marks = [sign(MARKS[`./original/petclass${kind}.webp`], kindWords(numberOf(looks, "qLevel"), kind)), lock, sign(MARKS[`./original/element${element}.webp`], elementWords(element))].map((one, index) => at(one, 7 + index * 17, 6, 16, 16));
    this.doll.replaceChildren(...marks, words(`Cấp: ${level}`, [67, 5, 64, 20], { align: "right" }), at(this.figure.view, 2, 22), this.small(this.state(pet, locked), 10, 144, 40), this.small(guard, 68, 144, 57));
    const about = numbersOf(pet);
    const [exp, life, close] = this.upright ? TOP_UPRIGHT : TOP;
    this.top.replaceChildren(...line("Exp", "", [exp[0], 44], [exp[1], exp[2]]), ...line("Mệnh", String(numberOf(about, "life")), [life[0], 44], [life[1], life[2]]), ...line("Trung thành", String(numberOf(about, "close")), [close[0], 44], [close[1], close[2]]));
    const shown = this.top.children[1] as HTMLElement;
    const tell = (words: string): void => fill(shown, words, exp[2] - 6);
    /** The experience is counted from the very first level, the original shows only that of this level. */
    petLevels().then((all) => {
      const cost = costOf(all, level);
      tell(cost ? `${Math.max(0, numberOf(pet, "exp") - (level > 0 ? all[level - 1]! : 0))}/${cost}` : "Cấp cao nhất");
    }).catch((error: unknown) => tell(wordsOf(error)));
    this.tellDeeds(pet);
  }
  private small(press: HTMLElement, x: number, y: number, width: number): HTMLElement {
    press.classList.add("small");
    return at(press, x, y, width, SMALL);
  }
  private readonly failed = (error: unknown): void => this.tell(wordsOf(error));
  private state(pet: Pet, locked: boolean): HTMLElement {
    if (isFighting(pet)) return button("Nghỉ", "pay", () => void this.session.setPetState(idOf(pet), PetState.rest).catch(this.failed));
    return button("Đấu", "pay", () => {
      const reason = whyNotFight(pet, numberOf(this.session.self, "level"));
      const fight = (): Promise<unknown> => this.session.setPetState(idOf(pet), PetState.fight);
      if (reason) this.tell(reason);
      else if (locked) void fight().catch(this.failed);
      else this.ask("Pet này sẽ bị khóa, xác nhận cho tham chiến?", "Đồng ý", fight);
    });
  }
  private tellDeeds(pet: Pet): void {
    const id = idOf(pet);
    const on = this.follows(pet);
    const follow = button(on ? "Thu hồi" : "Hiển", "pay", () => { follow.disabled = true; this.session.followPet(on ? 0 : id).catch(this.failed).finally(() => { follow.disabled = false; }); });
    const all: readonly (readonly [HTMLElement, string])[] = [
      [button("M.Hồn", "pay", () => soulWindows(this.session, this.ui, this.tell).bag(pet)), "M.Hồn"], [button("Tên", "pay", () => this.askName(pet)), "Đổi tên pet"], [button("Thả", "pay", () => this.release(pet)), "Thả"],
      [button("Túi", "pay", () => this.openBag(this.box, id)), "Dùng vật phẩm"], [follow, FOLLOWING],
    ];
    this.deeds.replaceChildren(...all.map(([press, told], index) => hint(this.small(press, this.upright ? 154 + index * 64 : TOP_DEEDS[index]!, 65, 40), told)));
  }
  /** A pet that wears gems cannot be given up. */
  private release(pet: Pet): void {
    const [id, name] = [idOf(pet), nameOf(pet)];
    if (ringsOf(pet).size > 0) return this.tell("Pet đã có Mệnh Hồn, không thể xóa");
    const free = (second?: string): void => void attempt(this.session, this.tell, this.session.freePet(id, second).then(() => this.tell(`Mất 1 pet: [${name}]`)), "Chưa thả được pet này.");
    askBox(this.ui, "Pet", `Xác nhận phóng sinh pet này?(${name})`, "Đồng ý", () => {
      if ((Number(pet.growRate) || 0) > PRECIOUS) askPassword(this.ui, "Xóa pet", SECOND, "Đồng ý", free); else free();
    });
  }
  /** Questions stand in the middle of the screen, as in the original. */
  private ask(question: string, yes: string, act: () => Promise<unknown>): void { askBox(this.ui, "Pet", question, yes, () => void act().catch(this.failed)); }
  private askName(pet: Pet): void {
    const word = Object.assign(nameInput(LONGEST_NAME), { value: nameOf(pet) });
    askWord(this.ui, "Đổi tên pet", "Tên mới pet:", word, "Đồng ý", (answer) => {
      const name = answer.trim();
      if (name && name !== nameOf(pet)) this.session.renamePet(idOf(pet), name).catch(this.failed);
    });
    word.select();
  }
}
