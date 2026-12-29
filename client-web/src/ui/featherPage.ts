/** "Vũ Hóa", the second page of evolution in the places of the original (PetEvolutionPanel): nine eggs around a circle, what every talent gains, the price and the evolved pets. */
import { askEnergy, LEAST_LEVEL } from "../game/energy.ts";
import { numberOf } from "../game/hero.ts";
import * as game from "../game/petFeather.ts";
import type { FeatherData, Stage } from "../game/petFeather.ts";
import { TALENT_NAMES } from "../game/petEvolution.ts";
import { APTITUDES, growthOf, starsOf } from "../game/petTraining.ts";
import { idOf, nameOf, numbersOf, starGrowth, type Pet } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { bagOf } from "../game/workshop.ts";
import { askBox, attempt } from "./ask.ts";
import { autoPress, type Rising } from "./autoRise.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { box, line, link, press } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { slot } from "./frame.ts";
import { Grid } from "./grid.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at, pager } from "./original.ts";
import { petItem } from "./petPick.ts";
import { petTip } from "./tips.ts";

const EGGS = [[137, 94], [163, 138], [155, 185], [119, 215], [70, 215], [33, 185], [25, 138], [51, 95], [95, 80]] as const;
const LOCKS = [[3, 171, 201], [6, 47, 201], [9, 110, 96]] as const;
const [GREEN, LIT_GREEN, RED, ORANGE] = ["#04fb04", "#00ff00", "#ff0000", "#fbb004"] as const;
/** The table names its talents in this order, the server and the steps in that of the names. */
const ORDER = ["Lực", "Nhẫn", "Xảo", "Trí", "Thần"] as const;
const [ON_PAGE, PER_ROW] = [10, 5] as const;
/** Where the right half begins, and how wide it is: it stands below on an upright phone. */
export const FEATHER_RIGHT = [225, 295] as const;
const picture = (path: string, left: number, top: number, width?: number, height?: number): HTMLImageElement => at(Object.assign(make("img"), { src: `/art/${path}`, alt: "" }), left, top, width, height);
const aptitude = (pet: Pet, name: string): number => numberOf(numbersOf(pet), `apt${APTITUDES.find(([, one]) => one === name)![0]}`);
export const carried = (session: Session, template: number): number => bagOf(session.things, (one) => one.template === template).reduce((sum, { count }) => sum + count, 0);
/** A thing that is needed, with how many the player carries. */
export function needSlot(session: Session, template: number, left: number, top: number): HTMLElement {
  const place = at(make("div", "", slot(undefined)), left, top, 34, 34);
  see(sampleOf({ equipment: false, template, count: carried(session, template), bound: false })).then((seen) => place.replaceChildren(hint(slot(seen.item), () => explain(seen)))).catch((error: unknown) => console.warn("A needed thing could not be shown.", error));
  return place;
}

export class FeatherPage {
  readonly left = make("div");
  readonly right = make("div");
  private chosen = 0;
  private page = 0;
  private isSafe = false;
  private isBusy = false;
  private readonly grid = new Grid("Tư chất", [233, 75, 280, 150], [["Tư Chất", 70], ["Cơ bản", 70], ["Vũ Hóa", 70], ["Cấp sau", 70]]);
  private readonly pages = pager((step) => { this.page += step; this.draw(); });
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly data: FeatherData) {
    this.grid.element.classList.add("middle", "feather-table");
  }

  choose(pet: number): void { this.chosen = pet; }
  draw(): void {
    const all = game.featheredPets(this.session.pets);
    const pet = all.find((one) => idOf(one) === this.chosen) ?? all[0];
    this.chosen = pet ? idOf(pet) : 0;
    const now = pet && game.stageOf(pet);
    this.left.replaceChildren(...this.circle(now), ...(pet ? this.names(pet) : []), ...this.list(all));
    this.right.replaceChildren(...this.table(pet, now), ...this.costs(pet, now));
  }
  private circle(now: Stage | undefined): readonly HTMLElement[] {
    const { ring, eggs, lock } = this.data;
    const lit = now ? EGGS.flatMap(([x, y], index) => { const egg = game.eggAt(index, now); return egg === undefined ? [] : [picture(eggs[egg]!, x, y)]; }) : [];
    return [picture(ring, 20, 80, 166, 170), ...lit, ...LOCKS.map(([stage, x, y]) => hint(picture(lock, x, y), `Chưa tăng đến cấp ${stage}, nếu thăng cấp thất bại, điểm sẽ trở về như cũ`))];
  }
  private names(pet: Pet): readonly HTMLElement[] {
    const growth = growthOf(pet) + (Number(numbersOf(pet).growRateAdd) || 0) + starGrowth(starsOf(pet));
    return ([["Tên", nameOf(pet), 259], ["Trưởng thành", String(Math.round(growth * 100) / 100), 280]] as const).map(([name, value, top]) => {
      const words = line(`${name}: ${value}`, [20, top, 195, 18]);
      words.replaceChildren(`${name}: `, make("b", "feather-green", value));
      return words;
    });
  }
  private list(all: readonly Pet[]): readonly HTMLElement[] {
    const pages = Math.max(1, Math.ceil(all.length / ON_PAGE));
    this.page = Math.min(Math.max(this.page, 0), pages - 1);
    this.pages.show(this.page, pages);
    const places = Array.from({ length: ON_PAGE }, (_, index) => {
      const pet = all[this.page * ON_PAGE + index];
      const place = at(slot(pet && petItem(pet), () => { if (pet) { this.chosen = idOf(pet); this.draw(); } }), 27 + 38 * (index % PER_ROW), 310 + 40 * Math.floor(index / PER_ROW), 34, 34);
      if (!pet) return place;
      place.ariaPressed = String(idOf(pet) === this.chosen);
      return hint(place, () => petTip(pet));
    });
    return [at(make("div", "well"), 20, 305, 200, 110), ...places, at(this.pages.view, 45, 387, 150, 23)];
  }
  private table(pet: Pet | undefined, now: Stage | undefined): readonly HTMLElement[] {
    this.grid.fill(pet && now ? ORDER.map((name) => {
      const [has, more] = game.gainOf(game.kindOf(pet), TALENT_NAMES.indexOf(name), now, this.data);
      return { id: name, cells: [name, String(aptitude(pet, name)), `+${has}`, game.isDone(now) ? "0" : `+${more}`] };
    }) : []);
    return [at(make("div", "well"), 225, 70, 295, 160), this.grid.element];
  }
  private costs(pet: Pet | undefined, now: Stage | undefined): readonly HTMLElement[] {
    const { self } = this.session;
    const points = numberOf(self, "npPnt");
    const cost = now ? game.pointsFor(now) : 0;
    const isDone = !now || game.isDone(now);
    const odds = now && game.oddsOf(now);
    const check = box("", [392, 301, 18, 18], this.isSafe, () => { this.isSafe = !this.isSafe; this.draw(); });
    check.ariaLabel = "Chọn Sử dụng Bùa Cầu Nguyện";
    const buttons = [press("Tăng 1 lần", [319, 382, 67, 23], "plain", () => pet && this.raise(pet)), ...(numberOf(self, "pmLevel") > 0 ? [press("Tăng 1 điểm", [404, 382, 77, 23], "plain", () => pet && this.raiseByGold(pet)), autoPress([254, 382, 58, 23], isDone, () => pet && this.rising(pet))] : [])];
    for (const one of buttons) one.disabled ||= this.isBusy || !pet;
    return [at(make("div", "well"), 225, 235, 295, 180),
      line("NLượng TNhiên: ", [255, 251, 108, 18], { color: GREEN, size: 13 }), line(String(points), [365, 251, 78, 18], { size: 13 }),
      line("Tiêu hao : ", [255, 265, 108, 18], { color: GREEN, size: 13 }), line(String(cost), [365, 265, 78, 18], { size: 13, color: isDone || cost > points ? RED : LIT_GREEN }), link("Nhận", [445, 265, 52, 22], () => this.energy()),
      line(`Xác suất tăng cấp thành công:${odds === undefined ? "" : `${odds}%`}`, [255, 280, 250, 18], { color: GREEN, size: 13 }),
      needSlot(this.session, game.PRAYER, 351, 301), check, line("Chọn Sử dụng", [392, 321, 100, 18], { color: ORANGE }),
      ...(now && !isDone ? [this.safeWords(game.prayersFor(now))] : []), ...buttons];
  }
  private safeWords(count: number): HTMLElement {
    const words = line(`Tiêu hao ${count} để tránh giảm tư chất`, [235, 352, 275, 18], { align: "center" });
    words.replaceChildren("Tiêu hao ", make("b", "feather-red", String(count)), " để tránh giảm tư chất");
    return words;
  }
  private energy(): void {
    if (numberOf(this.session.self, "level") < LEAST_LEVEL) return this.tell(`Cấp ${LEAST_LEVEL} trở lên mới mở được Năng Lượng Tự Nhiên.`);
    void attempt(this.session, this.tell, askEnergy(this.session), "Chưa mở được Năng Lượng Tự Nhiên.");
  }

  private raise(pet: Pet): void {
    const now = game.stageOf(pet);
    if (game.isDone(now)) return this.tell("Thần thú này đã Vũ Hóa đến cấp cao nhất!");
    if (numberOf(this.session.self, "npPnt") < game.pointsFor(now)) return this.tell("Không đủ Năng Lượng Tự Nhiên");
    if (this.isSafe && carried(this.session, game.PRAYER) < game.prayersFor(now)) return this.tell("Bùa Cầu Nguyện không đủ!");
    this.act(() => game.raise(this.session, pet, this.isSafe));
  }
  private raiseByGold(pet: Pet): void {
    const now = game.stageOf(pet);
    if (game.isDone(now)) return this.tell("Thần thú này đã Vũ Hóa đến cấp cao nhất!");
    askBox(this.ui, "Vũ Hóa", `Xác nhận tiêu phí ${number.format(game.goldFor(now))} vàng để Vũ Hóa đến Cảnh Giới ${now.round + 1} cấp ${game.nextSafe(now)}?`, () => this.act(() => game.raiseByGold(this.session, pet)));
  }
  private rising(pet: Pet): Rising {
    return { session: this.session, tell: this.tell, over: this.right, name: `Vũ Hóa ${nameOf(pet)}`, rise: { kind: "feather", target: idOf(pet) }, counted: "Số chặng đã qua", changed: (news) => { game.learnFeather(this.session, this.session.pets.get(idOf(pet)) ?? pet, news); this.draw(); } };
  }
  private act(ask: () => Promise<string | undefined>): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.draw();
    void attempt(this.session, this.tell, ask().then((words) => { if (words) this.tell(words); }), "Chưa Vũ Hóa được pet này.").finally(() => { this.isBusy = false; this.draw(); });
  }
}
