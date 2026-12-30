/** "Thiết lập pet" in the places of the original (PetFightConf): which pets stand for their owner in the arena, or watch over the farm. */
import "./petTeamPanel.css";
import { numberOf } from "../game/hero.ts";
import { clashes, memberOf, PLACES, type Place, type Team } from "../game/petArena.ts";
import { isLocked } from "../game/petTraining.ts";
import { idOf, looksOf, type Pet } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { make } from "./dom.ts";
import { line, press, told, type Spot } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { PetOrdersPanel } from "./petOrdersPanel.ts";
import { petItem } from "./petPick.ts";
import { petTip } from "./tips.ts";

const [ON_PAGE, IN_ROW, STEP] = [6, 3, 42];
const [FIRST_PLACE, PLACE_STEP] = [186, 68];
export interface TeamWork {
  readonly title: string; readonly guide: string; readonly yes: string; readonly done: string; readonly open: readonly Place[];
  /** A name by chance, only where the team still needs one. */
  readonly name?: string;
  /** Which pets may stand here, asked again after the team is loaded. Without it every locked pet may. */
  readonly fits?: (pet: number) => boolean;
  readonly load: () => Promise<Team>; readonly save: (team: Team) => Promise<void>;
}

export class PetTeamPanel {
  private box: HTMLElement | undefined;
  private work: TeamWork | undefined;
  private team: Team = new Map();
  private page = 0;
  private readonly body = make("div");
  private readonly turner = pager((step) => { this.page += step; this.draw(); });
  private readonly orders: PetOrdersPanel;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) { this.orders = new PetOrdersPanel(ui, tell); }

  open(work: TeamWork): void {
    this.close();
    [this.work, this.team, this.page] = [work, new Map(), 0];
    const area = (spot: Spot): HTMLElement => at(make("div", "well"), ...spot);
    this.box = originalWindow(work.title, { width: 530, height: 350 }, () => this.close(), area([5, 40, 160, 144]), area([4, 192, 161, 148]), area([170, 170, 350, 170]), told(work.guide, [170, 40, 350, 120]),
      line("Danh sách pet", [5, 45, 160, 20], { size: 14, align: "center" }), line("Danh sách lính", [4, 197, 161, 20], { size: 14, align: "center" }),
      line("Tạm thời chưa mở", [9, 256, 151, 20], { size: 14, color: "#9a9a9a", align: "center" }), ...(work.name ? [line("Tên nhóm:", [210, 190, 80, 20]), at(make("div", "field exact left", work.name), 295, 190, 175, 20)] : []), this.body, at(this.turner.view, 10, 158, 150));
    this.box.classList.add("team");
    this.draw();
    showWindow(this.ui, this.box);
    void attempt(this.session, this.tell, work.load().then((team) => { if (this.work === work) { this.team = new Map([...team].filter(([place, { pet }]) => work.open.includes(place) && this.session.pets.has(pet))); this.draw(); } }), "Chưa tải được đội pet.");
  }
  private close(): void {
    this.orders.close();
    dropWindow(this.box);
    [this.box, this.work] = [undefined, undefined];
  }
  /** Locked pets the player may lead, the strongest first. */
  private pets(): readonly Pet[] {
    const level = Number(this.session.self.level ?? 0);
    return [...this.session.pets.values()].filter((pet) => isLocked(pet) && (this.work?.fits?.(idOf(pet)) ?? true) && numberOf(looksOf(pet), "useLv") <= level).sort((one, two) => numberOf(two, "exp") - numberOf(one, "exp") || (Number(two.growRate) || 0) - (Number(one.growRate) || 0));
  }
  private put(pet: Pet): void {
    const place = this.work!.open.find((one) => !this.team.has(one));
    if (place === undefined) return this.tell("Đội đã đủ pet. Nhấn vào một pet trong đội để bỏ ra.");
    if (clashes(this.team, this.session.pets, place, pet)) return this.tell("Pet lặp lại");
    this.team = new Map([...this.team, [place, memberOf(pet)]]);
    this.draw();
  }
  private setOrders(place: Place): void {
    const member = this.team.get(place);
    const pet = member && this.session.pets.get(member.pet);
    if (!member || !pet) return this.tell("Hãy đặt vào pet cần xuất trận");
    this.orders.open(pet, member.orders, (orders) => { if (this.team.get(place)?.pet === member.pet) this.team = new Map([...this.team, [place, { ...member, orders }]]); });
  }
  private draw(): void {
    const { work } = this;
    if (!work) return;
    const all = this.pets();
    const pages = Math.max(1, Math.ceil(all.length / ON_PAGE));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.turner.show(this.page, pages);
    const show = (pet: Pet, done: () => void): HTMLElement => hint(slot(petItem(pet), done), () => petTip(pet));
    const chosen = new Set([...this.team.values()].map(({ pet }) => pet));
    const listed = Array.from({ length: ON_PAGE }, (_, index) => {
      const pet = all[this.page * ON_PAGE + index];
      const place = at(make("div", pet && chosen.has(idOf(pet)) ? "in-team" : "", pet ? show(pet, () => this.put(pet)) : slot(undefined)), 24 + (index % IN_ROW) * STEP, 74 + Math.floor(index / IN_ROW) * STEP);
      return place;
    });
    const placed = PLACES.flatMap((place, index) => {
      if (!work.open.includes(place)) return [];
      const pet = this.session.pets.get(this.team.get(place)?.pet ?? 0);
      const left = FIRST_PLACE + index * PLACE_STEP;
      const skills = press("Thiết lập kỹ năng", [left - 12, 258, 60, 20], "plain", () => this.setOrders(place), 11);
      return [at(make("div", "", pet ? show(pet, () => { this.team = new Map([...this.team].filter(([one]) => one !== place)); this.draw(); }) : slot(undefined)), left, 220), skills];
    });
    const save = press(work.yes, [300, 315, 90, 22], "plain", () => {
      if (this.team.size === 0) return this.tell("Đặt pet và lưu lại thiết lập");
      save.disabled = true;
      void attempt(this.session, this.tell, work.save(this.team).then(() => { if (this.work === work) this.close(); if (work.done) this.tell(work.done); }), "Chưa lưu được đội pet.").finally(() => { save.disabled = false; });
    });
    this.body.replaceChildren(...listed, ...placed, save);
  }
}
