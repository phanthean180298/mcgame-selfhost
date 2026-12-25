/** "Túi Mệnh Hồn" in the places of the original (PetSoulPanel, SoulExpPanel): the pets, two rings of eight gems around the chosen one, and the bag of gems. */
import "./petSoulPanel.css";
import { numberOf } from "../game/hero.ts";
import { idOf, looksOf, nameOf, type Pet } from "../game/pets.ts";
import * as souls from "../game/petSoul.ts";
import type { Gem, SoulData } from "../game/petSoul.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { number, soulData } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, tabsAt, type Spot } from "./exact.ts";
import { Figure } from "./figure.ts";
import { button } from "./frame.ts";
import { colourOf, film, gemTip, namesOf } from "./gemView.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, listUnder, originalWindow, pager, showWindow, tipOf } from "./original.ts";
import { petLine } from "./petPick.ts";

const CREAM = "#fffafa";
const [PLACE_WIDE, PLACE_TALL, BAG_STEP, IN_ROW, ON_PAGE] = [70, 65, 70, 4, 12];
/** The eight places around the ring. */
const RING = [[262, 63], [354, 101], [386, 184], [354, 265], [262, 303], [182, 265], [150, 184], [182, 101]] as const;
export const COLOUR_WORDS = ["#ffffff", "#00ff00", "#6495ed"] as const;
const ONLY_VIP = "Chỉ có VIP mới được sử dụng chức năng【Nhanh】";
const ONLY_HIGH_VIP = "VIP Kim Cương cam trở lên có thể phân giải nhanh Mệnh Hồn lam và thấp hơn";
type Where = "bag" | "ring";
interface Held { readonly where: Where; readonly place: number }

/** The colour up to which gems are dissolved at once, chosen from a list. */
export function dissolveChoice(chosen: number, level: number, tell: (words: string) => void, box: () => HTMLElement, changed: (index: number) => void): HTMLButtonElement {
  const open = make("button", "gem-option");
  open.type = "button";
  open.ariaLabel = "Chọn phẩm chất";
  open.addEventListener("click", () => listUnder(box(), make("div", "gem-menu", ...souls.DISSOLVES.map(([name, , vip], index) => {
    const one = button(name, "plain", () => { tipOf(box(), undefined); if (index === 2 && level < vip) return tell(ONLY_HIGH_VIP); changed(index); });
    one.ariaPressed = String(index === chosen);
    return one;
  })), open, () => tipOf(box(), undefined)));
  return open;
}
export function mayDissolve(index: number, level: number, tell: (words: string) => void): boolean {
  if (level >= souls.DISSOLVES[index]![2]) return true;
  tell(index === 2 ? ONLY_HIGH_VIP : ONLY_VIP);
  return false;
}

export class PetSoulPanel {
  private box: HTMLElement | undefined;
  private pourBox: HTMLElement | undefined;
  private data: SoulData | undefined;
  private pet = 0;
  private page = 0;
  private ring = 0;
  private upTo = 1;
  private held: Held | undefined;
  private readonly figure = new Figure(130, 122);
  private readonly body = make("div");
  private readonly turner = pager((step) => { this.page += step; this.draw(); });
  private readonly redraw = (): void => this.draw();
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly doors: { readonly oracle: () => void; readonly exchange: () => void }) {}

  open(pet?: Pet): void {
    this.close();
    if (pet) this.pet = idOf(pet);
    this.page = Math.max(0, Math.floor(this.pets().findIndex((one) => idOf(one) === this.pet) / ON_PAGE));
    this.box = originalWindow("Túi Mệnh Hồn", { width: 770, height: 410 }, () => this.close(), at(make("div", "well"), 140, 41, 620, 350), line("Danh sách pet", [38, 41, 100, 20], { size: 14, color: "#ffff00", tag: "h3" }),
      at(make("div", "well"), 465, 64, 290, 286), at(make("div", "soul-ring"), 185, 97, 224, 224), at(this.figure.view, 232, 166), at(this.turner.view, 13, 368, 126), this.body);
    this.box.classList.add("souls");
    this.session.selfChanged.add(this.redraw);
    this.session.petsChanged.add(this.redraw);
    showWindow(this.ui, this.box);
    void attempt(this.session, this.tell, soulData().then((data) => { this.data = data; this.draw(); }), "Chưa tải được Mệnh Hồn.");
  }
  private close(): void {
    dropWindow(this.box);
    this.closePour();
    this.box = undefined;
    this.session.selfChanged.delete(this.redraw);
    this.session.petsChanged.delete(this.redraw);
  }
  private closePour(): void { dropWindow(this.pourBox); this.pourBox = undefined; }
  private pets(): readonly Pet[] { return [...this.session.pets.values()].sort((one, two) => numberOf(two, "level") - numberOf(one, "level")); }
  private chosen(): Pet | undefined { return this.session.pets.get(this.pet) ?? this.pets()[0]; }
  private run(work: Promise<unknown>, failed: string): void { void attempt(this.session, this.tell, work, failed); }

  private draw(): void {
    const [{ box, data }, pet] = [this, this.chosen()];
    if (!box || !data) return;
    const { self } = this.session;
    const all = this.pets();
    const pages = Math.max(1, Math.ceil(all.length / ON_PAGE));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.turner.show(this.page, pages);
    if (pet) this.figure.show(String(looksOf(pet).resCode ?? ""), numberOf(pet, "colorCode") || numberOf(looksOf(pet), "colorCode"));
    const list = at(make("div", "well soul-pets", ...all.slice(this.page * ON_PAGE, (this.page + 1) * ON_PAGE).map((one) => petLine(one, one === pet, () => { this.pet = idOf(one); this.draw(); }))), 10, 64, 128, 296);
    const tabs = make("div", "", ...["1", "2"].map((name, index) => Object.assign(button(name, "plain", () => { this.ring = index; this.draw(); }), { ariaPressed: String(index === this.ring) })));
    tabs.className = "soul-tabs";
    const shards = press(`Mảnh Vỡ Mệnh Hồn: ${number.format(numberOf(self, "soulChip"))}`, [332, 62, 132, 16], "stone", () => this.doors.exchange());
    shards.classList.add("soul-link");
    const colour = line(souls.DISSOLVES[this.upTo]![0], [553, 361, 30, 18], { color: COLOUR_WORDS[this.upTo]!, align: "center" });
    const vip = numberOf(self, "pmLevel");
    this.body.replaceChildren(list, line("Tổng quan Mệnh Hồn", [170, 50, 160, 16], { color: CREAM }), line(`Exp Mệnh Hồn: ${number.format(numberOf(self, "soulExp"))}`, [340, 46, 122, 16], { color: CREAM }), shards,
      ...(pet ? RING.map((_, index) => this.ringPlace(pet, this.ring * souls.ON_RING + index + 1)) : []), tabsAt(tabs, 365, 343, [26, 26]),
      ...Array.from({ length: souls.ON_BAG }, (_, index) => this.bagPlace(index + 1)),
      press("Phân giải nhanh", [465, 361, 85, 20], "pay", () => { if (mayDissolve(this.upTo, vip, this.tell)) this.run(souls.dissolveAll(this.session, souls.DISSOLVES[this.upTo]![1]).then((count) => this.tell(count ? `Đã phân giải ${count} Mệnh Hồn.` : "Không có Mệnh Hồn nào để phân giải.")), "Chưa phân giải được."); }, 11),
      colour, at(dissolveChoice(this.upTo, vip, this.tell, () => box, (index) => { this.upTo = index; this.draw(); }), 584, 361, 16, 18), line("trở xuống", [603, 361, 50, 18], { color: CREAM }),
      press("Xủ quẻ", [660, 361, 85, 20], "pay", () => { this.close(); this.doors.oracle(); }));
  }
  /** One place with or without a gem. */
  private place(held: Held, [left, top]: readonly [number, number], gem: Gem | undefined, isOpen: boolean, shut: string, pressed: () => void): HTMLElement {
    const [row, data] = [gem && this.data!.rows[gem.id], this.data!];
    const view = make("button", `soul-place${isOpen ? "" : " shut"}`);
    view.type = "button";
    view.ariaLabel = row ? `${row.name} cấp ${row.level}` : isOpen ? "Ô trống" : shut;
    const whole = at(make("div", "soul-spot", view), left, top, PLACE_WIDE, PLACE_TALL);
    view.addEventListener("click", pressed);
    whole.addEventListener("dragover", (event) => event.preventDefault());
    whole.addEventListener("drop", (event) => { event.preventDefault(); this.dropOn(held); });
    if (!gem || !row) { if (!isOpen) hint(view, shut); return whole; }
    const [name, level] = namesOf(row);
    name!.style.top = "39px";
    level!.style.top = "50px";
    view.append(film(row), name!, level!);
    if (gem.isLocked) view.append(make("i", "soul-lock"));
    hint(view, () => gemTip(row, gem.id, data, gem));
    view.draggable = true;
    view.addEventListener("dragstart", () => { this.held = held; });
    const needs = souls.stillNeeds(gem, data);
    if (needs !== undefined && numberOf(this.session.self, "soulExp") >= needs) {
      const up = make("button", "soul-up");
      up.type = "button";
      hint(up, "Nhấp chọn thăng cấp Mệnh Hồn").ariaLabel = "Thăng cấp Mệnh Hồn";
      const pet = held.where === "ring" ? this.chosen() : undefined;
      up.addEventListener("click", () => askBox(this.ui, "Thăng cấp", `Xác nhận thăng cấp ${row.name}？`, "Thăng cấp", () => this.run(souls.levelUp(this.session, held.place, pet), "Chưa thăng cấp được.")));
      whole.append(up);
    }
    return whole;
  }
  private ringPlace(pet: Pet, place: number): HTMLElement {
    const [gem, isOpen] = [souls.ringsOf(pet).get(place), souls.isPlaceOpen(pet, place)];
    const isSecond = place > souls.ON_RING;
    const shut = isSecond ? "Pet cấp 80 trở lên có thể sử dụng Mệnh hồn" : `Pet cấp ${souls.RING_LEVELS[place - 1]} trở lên mới mở`;
    return this.place({ where: "ring", place }, RING[(place - 1) % souls.ON_RING]!, gem, isOpen, shut, () => {
      if (gem) return this.menu(place, [["Tháo", () => this.toBag(pet, place)]], true);
      if (isOpen || !isSecond) return isOpen ? undefined : this.tell(shut);
      const cost = souls.nextRingPrice(pet);
      if (!souls.hasSoulPlaces(pet) || cost === undefined) return this.tell(shut);
      askBox(this.ui, "Đục lỗ", `Đục lỗ Mệnh hồn cần ${number.format(cost)} exp mệnh hồn, xác nhận đục lỗ?`, "Đục lỗ", () => this.run(souls.openRingPlace(this.session, pet), "Chưa mở được ô này."));
    });
  }
  private bagPlace(place: number): HTMLElement {
    const { open, gems } = souls.bagOf(this.session.self);
    const [gem, isOpen, index] = [gems.get(place), place <= open, place - 1];
    const spot = [470 + (index % IN_ROW) * BAG_STEP, 69 + Math.floor(index / IN_ROW) * BAG_STEP] as const;
    return this.place({ where: "bag", place }, spot, gem, isOpen, "Cần 10 vàng để mở", () => {
      if (!isOpen) return askBox(this.ui, "Mở ô", "Mở ô trong Túi Xủ Quẻ cần 10 vàng, xác nhận mở?", "Mở", () => this.run(souls.openBagPlace(this.session), "Chưa mở được ô này."));
      if (!gem) return;
      const row = this.data!.rows[gem.id]!;
      const dissolve = (): void => this.run(souls.dissolve(this.session, place), "Chưa phân giải được.");
      this.menu(place, [["Gắn cho pet", () => this.toPet(place)], [gem.isLocked ? "Mở khóa" : "Khóa", () => this.run(souls.lock(this.session, place), "Chưa khóa được.")],
        ...(gem.isLocked ? [] : [["Truyền", () => this.askPour(place, gem)], ["Giải", () => (row.colour >= souls.COLOURS_TO_ASK ? askBox(this.ui, "Phân giải", `Xác nhận phân giải ${row.name}？`, "Phân giải", dissolve) : dissolve())]] as const)]);
    });
  }
  private menu(place: number, deeds: readonly (readonly [string, () => void])[], isRing = false): void {
    const { box } = this;
    const from = box?.querySelectorAll<HTMLElement>(".soul-spot")[isRing ? (place - 1) % souls.ON_RING : place - 1 + (this.chosen() ? souls.ON_RING : 0)];
    if (!box || !from) return;
    listUnder(box, make("div", "gem-menu", ...deeds.map(([name, done]) => button(name, "plain", () => { tipOf(box, undefined); done(); }))), from, () => tipOf(box, undefined));
  }
  private dropOn(to: Held): void {
    const [{ held }, pet] = [this, this.chosen()];
    this.held = undefined;
    if (!held || !pet || held.where === to.where) return;
    if (held.where === "bag") this.toPet(held.place, to.place); else this.toBag(pet, held.place, to.place);
  }
  private toPet(inBag: number, wanted = 0): void {
    const pet = this.chosen();
    const gem = souls.bagOf(this.session.self).gems.get(inBag);
    if (!pet || !gem) return;
    const place = wanted || souls.freePlace(pet);
    if (!place || !souls.isPlaceOpen(pet, place)) return this.tell(souls.hasSoulPlaces(pet) ? `${nameOf(pet)} không còn ô trống.` : "Pet cấp 80 trở lên có thể sử dụng Mệnh hồn");
    if (souls.hasKind(souls.ringsOf(pet), gem, this.data!, place)) return this.tell("Mệnh Hồn cùng loại không thể xuất hiện cùng lúc");
    this.run(souls.move(this.session, pet, inBag, place, true), "Chưa gắn được Mệnh Hồn này.");
  }
  private toBag(pet: Pet, onPet: number, wanted = 0): void {
    const place = wanted || souls.freeInBag(this.session.self);
    if (!place || place > souls.bagOf(this.session.self).open) return this.tell("Túi Mệnh Hồn đã đầy");
    this.run(souls.move(this.session, pet, place, onPet, false), "Chưa tháo được Mệnh Hồn này.");
  }
  /** "Truyền kinh nghiệm Mệnh Hồn". */
  private askPour(place: number, gem: Gem): void {
    const row = this.data!.rows[gem.id]!;
    const [needs, own] = [Math.max(0, row.need - gem.exp), numberOf(this.session.self, "soulExp")];
    const most = Math.min(needs, own);
    if (most <= 0) return this.tell("Không đủ kinh nghiệm");
    this.closePour();
    const spot = (left: number, width: number): Spot => [left, 48, width, 16];
    const [now, slider] = [line("", spot(100, 80), { color: CREAM }), at(make("input"), 10, 65, 155, 16)];
    Object.assign(slider, { type: "range", min: "0", max: String(most), value: String(most), ariaLabel: "Kinh nghiệm truyền" });
    const show = (): void => { now.textContent = `+${number.format(Number(slider.value))}`; };
    slider.addEventListener("input", show);
    show();
    const done = press("Xác nhận", [200, 68, 60, 22], "pay", () => { const share = Number(slider.value) / most; this.closePour(); if (share > 0) this.run(souls.pour(this.session, place, share), "Chưa truyền được kinh nghiệm."); });
    this.pourBox = originalWindow("Truyền kinh nghiệm Mệnh Hồn", { width: 270, height: 110 }, () => this.closePour(), line(`${row.name} Lv.${row.level}`, spot(15, 84), { color: colourOf(row) }), now,
      line(`${number.format(gem.exp + row.exp)}/${number.format(row.need + row.exp)}`, spot(178, 82), { color: CREAM, align: "right" }), slider, line(`Có thể truyền ${number.format(most)}`, [15, 83, 170, 16], { color: CREAM }), done);
    this.pourBox.classList.add("pour");
    showWindow(this.ui, this.pourBox);
  }
}
