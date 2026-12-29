/** The bar for quick use of the original: ten places for skills and things, three rows of them, keys 1 to 0. It stays in a fight. */
import "./quickBar.css";
import { numberOf } from "../game/hero.ts";
import { hindrance, useOf } from "../game/bag.ts";
import { lying, Places } from "../game/items.ts";
import { isOn } from "../game/options.ts";
import { nextRow, quickAt, ROW, type Quick } from "../game/quick.ts";
import type { Session } from "../game/session.ts";
import type { Fight } from "../fight.ts";
import { attempt } from "./ask.ts";
import { itemRow, potions, skillBook, skillRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button, panel, slot, tabs, type Item } from "./frame.ts";
import { see } from "./itemView.ts";
import { hint } from "./hover.ts";
import { skillTip, thingTip } from "./tips.ts";
import { sample } from "./bench.ts";

/** Skills one can use in a fight have this kind. */
const USABLE = 1;
/** What a skill pulled out of the skill window carries. */
export const SKILL_DRAG = "application/x-skill";
const LONG_PRESS = 500;
/** The setting of the original that keeps the bar as it is. */
const LOCK = "ubl";
const PLAIN = new Set(["one", "many"]);
const ROWS = 3;
/** "Triển khai nhanh trong chiến đấu": all three rows show in a fight, where the screen has the room. */
const WIDE = "battleStExpan";
const ROOM = "(min-width: 960px) and (min-height: 481px)";

export class QuickBar {
  private row = 0;
  private turn = 0;
  private picker: HTMLElement | undefined;
  private shown: readonly (Quick | undefined)[] = [];
  private readonly places = make("div", "quick-rows");
  private readonly bar = make("nav", "quick-bar");
  private readonly page = make("output", "", "1");
  private readonly auto = make("button", "word-btn");
  private readonly draw = (): void => void this.redraw().catch((error: unknown) => console.warn(wordsOf(error)));

  constructor(private readonly session: Session, private readonly fight: Fight, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    const step = (words: string, name: string, by: number): HTMLElement => {
      const element = make("button", "quick-step", words);
      Object.assign(element, { type: "button", ariaLabel: name });
      element.addEventListener("click", () => { this.row = nextRow(this.row, by); this.draw(); });
      return element;
    };
    this.auto.type = "button";
    this.auto.addEventListener("click", () => fight.setAuto(!fight.auto));
    const square = hint(make("button", "auto-square"), "Tự động đánh trong trận");
    const lock = hint(make("button", "quick-lock"), "Khóa thanh dùng nhanh để không đổi nhầm ô");
    for (const element of [square, lock]) element.type = "button";
    lock.ariaLabel = "Khóa thanh dùng nhanh";
    const drawLock = (): void => { lock.ariaPressed = String(this.locked); };
    lock.addEventListener("click", () => void attempt(session, tell, session.setOptions({ [LOCK]: !this.locked }), "Chưa khóa được thanh dùng nhanh."));
    session.settingsChanged.add(drawLock);
    drawLock();
    square.addEventListener("click", () => fight.setAuto(!fight.auto));
    fight.onAuto = (on) => {
      this.auto.textContent = on ? "Auto bật" : "Auto tắt";
      square.textContent = "Auto\nbật";
      for (const element of [this.auto, square]) element.ariaPressed = String(on);
    };
    fight.onAuto(fight.auto);
    const inside = make("div", "quick-inside", this.places, make("div", "quick-page", step("↑", "Hàng trước", -1), this.page, step("↓", "Hàng sau", 1)), this.auto);
    const fold = make("button", "side-fold");
    Object.assign(fold, { type: "button", ariaLabel: "Ẩn hoặc hiện thanh dùng nhanh", ariaExpanded: "true" });
    fold.addEventListener("click", () => { inside.hidden = !inside.hidden; fold.ariaExpanded = String(!inside.hidden); });
    const { bar } = this;
    bar.append(inside, fold, lock, square);
    bar.ariaLabel = "Thanh dùng nhanh";
    ui.append(bar);
    for (const changed of [session.settingsChanged, session.thingsChanged, session.skillsChanged]) changed.add(this.draw);
    addEventListener("keydown", ({ key, target, repeat, ctrlKey, metaKey, altKey }) => {
      if (repeat || ctrlKey || metaKey || altKey || !/^\d$/.test(key) || (target as Element).closest?.("input, textarea")) return;
      const wide = fight.fighting && isOn(session.settings[WIDE]) && matchMedia(ROOM).matches;
      this.press((wide ? 0 : this.row * ROW) + (Number(key) + ROW - 1) % ROW);
    });
    this.draw();
  }

  private async redraw(): Promise<void> {
    const turn = ++this.turn;
    this.page.textContent = String(this.row + 1);
    const { session } = this;
    const all = await Promise.all(Array.from({ length: ROW * ROWS }, async (_, index): Promise<{ quick: Quick | undefined; item: Item | undefined }> => {
      const saved = quickAt(session.settings, index + 1);
      if (!saved) return { quick: undefined, item: undefined };
      if (saved.kind === "item") {
        const row = await itemRow(false, saved.id);
        return { quick: saved, item: { name: row?.[0] ?? "", picture: row?.[1] ? `/art/icons/${row[1]}` : "", quality: "common", count: session.pileOf(saved.id).count, ...(row ? { tip: () => thingTip(session.pileOf(saved.id).thing ?? sample(false, saved.id), row, { name: row[0], picture: row[1] ? `/art/icons/${row[1]}` : "", quality: "common" }) } : {}) } };
      }
      const id = await this.nowOf(saved.id);
      const row = await skillRow(id);
      return { quick: { kind: "skill", id }, item: { name: row?.[0] ?? "", picture: row?.[1] ? `/art/icons/${row[1]}` : "", quality: "common", count: 1, tip: () => skillTip(id) } };
    }));
    if (turn !== this.turn) return;
    this.shown = all.map(({ quick }) => quick);
    this.bar.classList.toggle("wide", isOn(session.settings[WIDE]));
    this.places.replaceChildren(...Array.from({ length: ROWS }, (_, row) => {
      const places = make("div", "quick-places", ...all.slice(row * ROW, (row + 1) * ROW).map(({ item }, index) => this.place(item, row * ROW + index)));
      places.dataset.row = String(row + 1);
      places.classList.toggle("now", row === this.row);
      return places;
    }));
  }
  /** A skill that went up a level has another number. */
  private async nowOf(id: number): Promise<number> {
    const learned = new Set(this.session.learned.map((one) => one.id));
    if (learned.has(id)) return id;
    const family = (await skillBook(numberOf(this.session.self, "classId"))).find(([, , steps]) => steps.some(([step]) => step === id));
    return family?.[2].findLast(([step]) => learned.has(step))?.[0] ?? id;
  }
  private place(item: Item | undefined, index: number): HTMLElement {
    let held = 0;
    let wasLong = false;
    const long = (): void => { wasLong = true; this.pick(index); };
    const element = slot(item, () => { if (!wasLong) this.press(index); wasLong = false; });
    element.append(make("small", "", String((index + 1) % ROW)));
    /** A long press changes the place, so it shows no tip here. */
    element.dataset.holds = "";
    if (item?.tip) { const { tip } = item; hint(element, async () => { const told = await tip(); if (told instanceof HTMLElement) told.append(make("p", "fact soft", "Bấm chuột phải để đổi")); return told; }); }
    if (!item) element.title = "Bấm để đặt chiêu hoặc vật phẩm";
    element.classList.toggle("none", item?.count === 0);
    element.addEventListener("dragover", (event) => { if (event.dataTransfer?.types.includes(SKILL_DRAG)) event.preventDefault(); });
    element.addEventListener("drop", (event) => {
      const id = Number(event.dataTransfer?.getData(SKILL_DRAG));
      if (!id) return;
      event.preventDefault();
      if (this.locked) this.tell("Thanh dùng nhanh đang khóa. Bấm nút ổ khóa để mở."); else this.save(index + 1, { kind: "skill", id });
    });
    element.addEventListener("contextmenu", (event) => { event.preventDefault(); if (!wasLong) this.pick(index); });
    element.addEventListener("pointerdown", ({ pointerType }) => { wasLong = false; if (pointerType !== "mouse") held = window.setTimeout(long, LONG_PRESS); });
    for (const end of ["pointerup", "pointerleave", "pointercancel"]) element.addEventListener(end, () => clearTimeout(held));
    return element;
  }

  private press(index: number): void {
    const quick = this.shown[index];
    if (!quick) return this.pick(index);
    if (this.fight.fighting) return this.fight.quick(quick);
    if (quick.kind === "skill") return this.tell("Chiêu chỉ dùng được trong trận.");
    void this.use(quick.id).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async use(template: number): Promise<void> {
    const { thing } = this.session.pileOf(template);
    if (!thing) return this.tell("Đã hết vật phẩm này.");
    const { row, item } = await see(thing);
    const stop = hindrance(this.session.self, row[3], row[5]);
    if (stop) return this.tell(stop);
    if (!PLAIN.has(useOf(thing, row[6], row[7]) ?? "")) return this.tell(`Hãy mở túi để dùng ${item.name}.`);
    await attempt(this.session, this.tell, this.session.use(thing.id, 1, false), "Chưa dùng được vật phẩm này.");
  }

  private save(place: number, quick: Quick | undefined): void { void attempt(this.session, this.tell, this.session.setQuick(place, quick), "Chưa lưu được."); }
  private get locked(): boolean { return this.session.settings[LOCK] === true; }
  /** What may lie in a place: learned skills, and things that can be used. */
  private pick(index: number): void {
    if (this.locked) return this.tell("Thanh dùng nhanh đang khóa. Bấm nút ổ khóa để mở.");
    this.closePicker();
    const place = index + 1;
    const [skills, things] = [make("div", "slots well"), make("div", "slots well")];
    const put = (quick: Quick | undefined): void => {
      this.closePicker();
      this.save(place, quick);
    };
    const box = panel(`Ô nhanh ${(index + 1) % ROW}`, () => this.closePicker(), tabs([{ name: "Kỹ năng", body: skills }, { name: "Vật phẩm", body: things }]),
      ...(this.shown[index] ? [make("div", "row", button("Bỏ trống", "plain", () => put(undefined)))] : []));
    box.classList.add("quick-picker");
    this.picker = box;
    this.ui.append(box);
    box.querySelector<HTMLElement>(".close")!.focus({ preventScroll: true });
    this.fill(skills, things, put).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async fill(skills: HTMLElement, things: HTMLElement, put: (quick: Quick) => void): Promise<void> {
    const { session } = this;
    const named = (item: Item, quick: Quick): HTMLElement => slot(item, () => put(quick));
    const known = await Promise.all(session.learned.map(async ({ id }) => ({ id, row: await skillRow(id) })));
    const usable = known.flatMap(({ id, row }) => (row?.[2] === USABLE ? [named({ name: row[0], picture: row[1] ? `/art/icons/${row[1]}` : "", quality: "common", count: 1, tip: () => skillTip(id) }, { kind: "skill", id })] : []));
    skills.replaceChildren(...(usable.length > 0 ? usable : [make("p", "", "Chưa có chiêu chủ động nào.")]));
    const drinks = await potions();
    const kinds = new Map([...lying(session.things, Places.bag).values()].filter(({ equipment }) => !equipment).map((thing) => [thing.template, thing]));
    const seen = await Promise.all([...kinds.values()].map(see));
    const fit = seen.filter(({ thing, row }) => drinks[thing.template] || PLAIN.has(useOf(thing, row[6], row[7]) ?? ""));
    things.replaceChildren(...(fit.length > 0 ? fit.map(({ thing, item }) => named({ ...item, count: session.pileOf(thing.template).count }, { kind: "item", id: thing.template })) : [make("p", "", "Trong túi không có vật phẩm dùng nhanh được.")]));
  }
  private closePicker(): void {
    this.picker?.remove();
    this.picker = undefined;
  }
}
