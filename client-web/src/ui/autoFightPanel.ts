/** The settings of the automatic fight in the places of the original (BattleSettingPanel.as, 472 x 438): the character at the left, its pet at the right. A press on a place chooses what lies there. */
import "./autoFightPanel.css";
import type { Fight } from "../fight.ts";
import { placeOf, planOf, savedItem, savedSkill, shareKeyOf, type Need, type Plan } from "../game/autoFight.ts";
import type { Medicine } from "../game/aids.ts";
import type { Skill } from "../game/battle.ts";
import type { Quick } from "../game/quick.ts";
import type { Session } from "../game/session.ts";
import type { Row } from "../game/tactics.ts";
import { attempt } from "./ask.ts";
import { skillRow } from "./data.ts";
import { at, make, wordsOf } from "./dom.ts";
import { box, line, lines, press } from "./exact.ts";
import { button, panel, slot, tabs, type Item } from "./frame.ts";
import { see } from "./itemView.ts";
import { dropWindow, originalWindow, showWindow } from "./original.ts";
import { skillTip } from "./tips.ts";
import { sample } from "./bench.ts";
import { SKILL_DRAG } from "./quickBar.ts";

const SIZE = { width: 472, height: 438 };
const SLOT = 34;
const SIDES: Readonly<Record<Row, number>> = { hero: 10, pet: 240 };
const TITLES: Readonly<Record<Row, string>> = { hero: "Thao tác nhân vật", pet: "Thao tác pet" };
/** Both cares for others are called "Pet hỗ trợ" in the original, though the first looks after players. The tips say so. */
const CARES: Readonly<Record<Need, readonly [words: string, top: number]>> = { life: ["Phục hồi HP", 148], mana: ["Phục hồi MP", 218], mates: ["Pet hỗ trợ", 286], pets: ["Pet hỗ trợ", 371] };
const FOR: Readonly<Record<Need, string>> = { life: "Phục hồi HP", mana: "Phục hồi MP", mates: "Hỗ trợ người chơi cùng đội", pets: "Hỗ trợ pet cùng đội" };

export class AutoFightPanel {
  private box: HTMLElement | undefined;
  private picker: HTMLElement | undefined;
  private turn = 0;
  private readonly body = make("div");
  private readonly draw = (): void => void this.redraw().catch((error: unknown) => this.tell(wordsOf(error)));

  constructor(private readonly session: Session, private readonly fight: Fight, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    this.box = originalWindow("Tự động chiến đấu", SIZE, () => this.close(), this.body);
    this.box.classList.add("auto-fight");
    for (const changed of this.sources()) changed.add(this.draw);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    this.turn += 1;
    for (const changed of this.sources()) changed.delete(this.draw);
    this.closePicker();
    dropWindow(this.box);
    this.box = undefined;
  }
  private sources(): readonly Set<() => void>[] { return [this.session.settingsChanged, this.session.petsChanged, this.session.thingsChanged]; }

  private async redraw(): Promise<void> {
    const turn = ++this.turn;
    const sides = await Promise.all((["hero", "pet"] as const).map((row) => this.side(row)));
    if (turn !== this.turn) return;
    this.body.replaceChildren(...sides.flat(), at(make("i", "auto-fight-rule"), 238, 40, 2, 373), line("Phím tắt (S) dùng để mở ô kỹ năng", [126, 410, 220, 18], { align: "center" }));
  }
  private async side(row: Row): Promise<readonly HTMLElement[]> {
    const left = SIDES[row];
    const settings = this.session.fightSettings(row);
    const title = line(TITLES[row], [left + 13, 41, 100, 18], { color: "#ffe98a", tag: "h3" });
    if (!settings) return [title, lines("Chưa có pet ra trận.", [left + 13, 71, 200, 40])];
    const plan = planOf(settings, row, this.fight.guards[row]);
    const choose = (what: Need | "blow"): void => this.pick(row, what, plan);
    const blow = plan.blow > 0 ? await this.itemOf(row, { kind: "skill", id: plan.blow }) : undefined;
    const cares = await Promise.all(plan.cares.map(async ({ need, use, below }) => {
      const [words, top] = CARES[need];
      return [line(words, [left + 76, top - 17, 100, 18]), this.place(await (use && this.itemOf(row, use)), FOR[need], left + 10, top, () => choose(need), (event) => this.drop(row, need, event)), ...this.slider(row, need, FOR[need], below, left + 45, top)];
    }));
    return [title, press("Kỹ năng tấn công", [left + 120, 41, 100, 18], "plain", () => choose("blow")), this.place(blow, "Kỹ năng tấn công", left + 10, 71, () => choose("blow"), (event) => this.drop(row, "blow", event)),
      lines("Chọn kỹ năng đánh mặc định\nĐể trống là tấn công thường", [left + 48, 71, 170, 39]),
      box("Tự động phòng ngự", [left + 58, 111, 140, 20], plan.guards, () => { this.fight.guards = { ...this.fight.guards, [row]: !plan.guards }; this.draw(); }), ...cares.flat()];
  }
  private place(item: Item | undefined, name: string, left: number, top: number, act: () => void, drop: (event: DragEvent) => void): HTMLElement {
    const element = at(slot(item, act), left, top, SLOT, SLOT);
    if (!item) { element.title = `${name}: bấm để chọn`; element.ariaLabel = element.title; }
    element.classList.toggle("none", item?.count === 0);
    element.addEventListener("dragover", (event) => event.preventDefault());
    element.addEventListener("drop", (event) => { event.preventDefault(); drop(event); });
    return element;
  }
  /** Saved when it is let go, not at every step. */
  private slider(row: Row, need: Need, name: string, below: number, left: number, top: number): readonly HTMLElement[] {
    const input = Object.assign(make("input", "auto-fight-share"), { type: "range", min: "0", max: "100", value: String(below), ariaLabel: `${name} khi dưới mức` });
    const now = line(`${below}%`, [left + 55, top - 2, 50, 16], { align: "center", size: 11 });
    input.addEventListener("input", () => { now.textContent = `${input.value}%`; });
    input.addEventListener("change", () => this.save(row, { [shareKeyOf(row, need)]: Number(input.value) }));
    return [line("0%", [left, top - 2, 40, 16], { size: 11 }), now, line("100%", [left + 118, top - 2, 44, 16], { align: "right", size: 11 }), at(input, left, top + 14, 160, 18)];
  }
  private save(row: Row, changes: Readonly<Record<string, number>>): void {
    void attempt(this.session, this.tell, this.session.setFight(row, changes), "Chưa lưu được.");
  }

  private async itemOf(row: Row, { kind, id }: Quick): Promise<Item> {
    if (kind === "item") return { ...(await see(sample(false, id))).item, count: this.session.pileOf(id).count };
    const now = this.fight.skillNow(row, id)?.id;
    const about = await skillRow(now ?? id);
    return { name: about?.[0] ?? "", picture: about?.[1] ? `/art/icons/${about[1]}` : "", quality: "common", count: now === undefined ? 0 : 1, tip: () => skillTip(now ?? id) };
  }
  private pick(row: Row, what: Need | "blow", plan: Plan): void {
    this.closePicker();
    const put = (changes: Readonly<Record<string, number>>, skill?: Skill): void => {
      this.closePicker();
      this.put(row, what, changes, skill);
    };
    const skills = this.fight.usable(row).map((skill) => slot({ name: skill.name, picture: skill.icon, quality: "common", count: 1, tip: () => skillTip(skill.id) }, () => put(savedSkill(row, what, skill.id), skill)));
    const things = make("div", "slots well");
    const pages = [
      ...(what === "mana" ? [] : [{ name: "Kỹ năng", body: make("div", "slots well", ...(skills.length > 0 ? skills : [make("p", "", "Chưa có chiêu chủ động nào.")])) }]),
      ...(what === "blow" ? [] : [{ name: "Vật phẩm", body: things }]),
    ];
    const isSet = what === "blow" ? plan.blow > 0 : plan.cares.some(({ need, use }) => need === what && use !== undefined);
    const picker = panel(what === "blow" ? "Kỹ năng tấn công" : FOR[what], () => this.closePicker(), tabs(pages),
      ...(isSet ? [make("div", "row", button("Bỏ trống", "plain", () => put({ [`bs${placeOf(row, what)}`]: 0 })))] : []));
    picker.classList.add("quick-picker");
    this.picker = picker;
    this.ui.append(picker);
    picker.querySelector<HTMLElement>(".close")!.focus({ preventScroll: true });
    if (what !== "blow") this.fillThings(things, row, what, put).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private put(row: Row, what: Need | "blow", changes: Readonly<Record<string, number>>, skill?: Skill): void {
    void attempt(this.session, this.tell, skill ? this.session.setFightSkill(row, placeOf(row, what), skill, changes) : this.session.setFight(row, changes), "Chưa lưu được.");
  }
  /** As in the original a skill of the skill window or a thing of the bag can be put here. What does not fit is left alone. */
  private drop(row: Row, what: Need | "blow", { dataTransfer }: DragEvent): void {
    const id = Number(dataTransfer?.getData(SKILL_DRAG));
    const skill = id > 0 && what !== "mana" ? this.fight.usable(row).find((one) => one.id === id) : undefined;
    if (skill) return this.put(row, what, savedSkill(row, what, skill.id), skill);
    const from = Number(dataTransfer?.getData("text/plain"));
    const template = from > 0 && what !== "blow" ? [...this.session.things.values()].find(({ place, equipment }) => place === from && !equipment)?.template : undefined;
    if (what !== "blow" && template !== undefined && this.fitting(row, what).some(({ thing }) => thing.template === template)) this.put(row, what, savedItem(row, what, template));
  }
  /** The pet may only take what works on pets too. */
  private fitting(row: Row, what: Need): readonly Medicine[] {
    const forPet = row === "pet" || what === "pets";
    return this.fight.medicinesNow().filter(({ on }) => on === "friend" || (on === "hero" && !forPet));
  }
  private async fillThings(things: HTMLElement, row: Row, what: Need, put: (changes: Readonly<Record<string, number>>) => void): Promise<void> {
    const seen = await Promise.all(this.fitting(row, what).map(({ thing }) => see(thing)));
    things.replaceChildren(...(seen.length > 0 ? seen.map(({ thing, item }) => slot({ ...item, count: this.session.pileOf(thing.template).count }, () => put(savedItem(row, what, thing.template)))) : [make("p", "", "Trong túi không có vật phẩm dùng được trong trận.")]));
  }
  private closePicker(): void {
    this.picker?.remove();
    this.picker = undefined;
  }
}
