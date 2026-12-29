/** The skill window of the original: seven kinds of skills down the side, five to a page. Every row has the levels 1 to 10 and a button that learns or raises; what a level does and what the next one asks for show under the mouse. */
import "./skillPanel.css";
import { numberOf } from "../game/hero.ts";
import { lying, Places } from "../game/items.ts";
import { From, has, needLines, needsOf, nextOf, skillsOf, stepOf, type Known, type Need, type NeedLine, type Step } from "../game/skills.ts";
import type { Session } from "../game/session.ts";
import { askBox } from "./ask.ts";
import { itemRow, number, skillBook, skillRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { line } from "./exact.ts";
import { choose, type FightChoice } from "./forFight.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { SKILL_DRAG } from "./quickBar.ts";
import { skillTip } from "./tips.ts";

/** In the order of `From`. */
const TABS = ["Chủ động", "Bị động", "Hôn nhân", "Luyện", "Bang hội", "T khí", "KN sống"];
const SIZE = { width: 372, height: 358 };
const [ON_PAGE, ROW, LEVELS, WEAPON_LEVELS] = [5, 47, 10, 3];
/** Skills one can use in a fight have this kind. */
const USABLE = 1;
/** Where the row keeps its levels, and how wide one is in the picture. */
const [FIRST_LEVEL, LEVEL_WIDE, LAST_WIDE] = [100, 16, 36];
interface Offer { readonly known: Known; readonly name: string; readonly next: Step | undefined; readonly ready: boolean; readonly book: number | undefined; readonly lines: readonly NeedLine[] }

export class SkillPanel {
  private box: HTMLElement | undefined;
  private readonly list = make("div", "well skill-list");
  private readonly heads = make("div", "tabs side");
  private readonly points = line("", [64, 334, 100, 18]);
  private readonly pages = pager((step) => { this.page += step; this.draw(); });
  private tab: number = From.active;
  private page = 0;
  private busy = false;
  private choice: FightChoice<number> | undefined;
  private turn = 0;
  private readonly draw = (): void => void this.redraw().catch((error: unknown) => this.tell(wordsOf(error)));

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.heads.role = "tablist";
    this.heads.append(...TABS.map((name, index) => {
      const head = make("button", "", name);
      Object.assign(head, { type: "button", role: "tab" });
      head.addEventListener("click", () => this.show(index));
      return head;
    }));
  }

  toggle(): void {
    if (this.box) return this.close();
    this.box = originalWindow("Kỹ năng", SIZE, () => this.close(), at(this.heads, 7, 50), at(this.list, 30, 40, 332, 290), at(this.pages.view, 202, 295), at(make("i", "skill-points"), 47, 334, 16, 16), hint(this.points, "Kinh nghiệm kỹ năng"));
    this.box.classList.add("skills-window");
    this.box.classList.toggle("in-fight", this.choice !== undefined);
    showWindow(this.ui, this.box);
    for (const changed of this.sources()) changed.add(this.draw);
    this.show(From.active);
  }
  close(): void {
    this.turn += 1;
    for (const changed of this.sources()) changed.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
    const { choice } = this;
    this.choice = undefined;
    choice?.away();
  }
  /** In a fight a press on a skill chooses it for this turn, and nothing is learned. */
  serveFight(choice: FightChoice<number>): void {
    this.leaveFight();
    this.close();
    this.choice = choice;
    this.toggle();
  }
  leaveFight(): void {
    if (!this.choice) return;
    this.choice = undefined;
    this.close();
  }
  private sources(): readonly Set<() => void>[] {
    return [this.session.skillsChanged, this.session.selfChanged, this.session.thingsChanged];
  }
  private show(tab: number): void {
    [this.tab, this.page] = [tab, 0];
    [...this.heads.children].forEach((head, index) => { head.ariaSelected = String(index === tab); });
    this.draw();
  }

  private async redraw(): Promise<void> {
    const turn = ++this.turn;
    const { self, learned } = this.session;
    const all = skillsOf(await skillBook(numberOf(self, "classId")), learned, self).filter(({ family }) => family[0] === this.tab);
    const pages = Math.max(1, Math.ceil(all.length / ON_PAGE));
    this.page = Math.min(Math.max(this.page, 0), pages - 1);
    const rows = await Promise.all(all.slice(this.page * ON_PAGE, (this.page + 1) * ON_PAGE).map((known, index) => this.row(known, index)));
    if (turn !== this.turn) return;
    this.list.replaceChildren(...rows);
    this.pages.show(this.page, pages);
    this.points.textContent = number.format(numberOf(self, "expSkill"));
  }
  private async row(known: Known, index: number): Promise<HTMLElement> {
    const [id] = stepOf(known);
    const [name, icon, kind] = (await skillRow(id)) ?? [`Kỹ năng ${id}`, "", 0];
    const press = (wanted = id): void => { if (this.choice) choose(this.choice, wanted, this.tell); };
    const picture = hint(slot({ name, picture: icon ? `/art/icons/${icon}` : "", quality: "common", count: 1 }, () => press()), () => skillTip(id));
    if (has(known) && kind === USABLE) this.carries(picture, id);
    const row = at(make("div", has(known) ? "skill-row" : "skill-row unknown", at(picture, 6, 3), at(make("span", "skill-name", name), 45, 2, 54, 37), ...this.levels(known, press)), 7, 5 + index * ROW, 320, 41);
    if (this.choice?.why(id)) row.classList.add("lacking");
    if (this.tab !== From.marriage) row.append(at(this.learn(await this.offer(known, name)), 283, 7, 32, 26));
    return row;
  }
  /** A skill is pulled onto the bar for quick use, as in the original. */
  private carries(picture: HTMLElement, id: number): void {
    picture.draggable = true;
    picture.addEventListener("dragstart", ({ dataTransfer }) => dataTransfer?.setData(SKILL_DRAG, String(id)));
  }
  /** A press on a learned level uses the skill at that level, as in the original: the cost and for some the element are its own. */
  private levels({ family, at: own }: Known, press: (id?: number) => void): readonly HTMLElement[] {
    return Array.from({ length: family[0] === From.artifact ? WEAPON_LEVELS : LEVELS }, (_, index) => {
      const level = make("button", "skill-level");
      const step = family[2][index];
      Object.assign(level, { type: "button", ariaLabel: `Cấp ${index + 1}`, ariaDisabled: String(index > own) });
      level.style.backgroundPositionX = `${-index * LEVEL_WIDE}px`;
      level.addEventListener("click", () => { if (index <= own) press(step?.[0]); });
      if (step) hint(level, () => skillTip(step[0]));
      return at(level, FIRST_LEVEL + index * LEVEL_WIDE, 7, index === LEVELS - 1 ? LAST_WIDE : LEVEL_WIDE, 27);
    });
  }

  private async offer(known: Known, name: string): Promise<Offer> {
    const { self, things } = this.session;
    const [from, template] = known.family;
    const next = nextOf(known);
    if (!next) return { known, name, next, ready: false, book: undefined, lines: [] };
    const needs: readonly Need[] = needsOf(next, self);
    const byBook = !has(known) && (from === From.active || from === From.passive);
    const owned = byBook ? [...lying(things, Places.bag).values()].find((one) => !one.equipment && one.template === template) : undefined;
    const title = byBook ? (template ? (await itemRow(false, template))?.[0] ?? name : `${name} (chưa có trong game)`) : undefined;
    return { known, name, next, ready: needs.every(({ met }) => met) && (!byBook || owned !== undefined), book: owned?.id, lines: needLines(known, name, next, self, title === undefined ? undefined : { name: title, met: owned !== undefined }) };
  }
  private learn({ known, name, next, ready, book, lines }: Offer): HTMLElement {
    const isNew = !has(known);
    const press = make("button", "skill-learn", !next ? "Đầy cấp" : isNew ? "Học" : "Nâng");
    press.type = "button";
    press.disabled = !next || !ready || this.busy || this.choice !== undefined;
    press.addEventListener("click", () => {
      if (!next) return;
      askBox(this.ui, "Kỹ năng", isNew ? `Bạn xác nhận học: ${name}?` : `Bạn xác nhận thăng cấp: ${name}?`, () => this.pay(known, next, book));
    });
    /** A button that is off hears no mouse, so the tip belongs to what holds it. */
    return hint(make("div", "skill-deed", press), () => (next ? make("div", "skill-needs", ...lines.map(({ words, met }) => make("p", met ? "" : "lacking", words))) : "Đã max cấp"));
  }
  private pay(known: Known, next: Step, book: number | undefined): void {
    if (this.busy) return;
    this.busy = true;
    this.draw();
    const asked = book === undefined ? this.session.learnSkill(next[0], known.family[0], has(known)) : this.session.use(book, 1, false);
    asked.catch((error: unknown) => this.tell(wordsOf(error))).finally(() => { this.busy = false; this.draw(); });
  }
}
