/** The skill window: what the character knows, what can still be learned, and the price of the next level. */
import "./skillPanel.css";
import { numberOf } from "../game/hero.ts";
import { lying, Places } from "../game/items.ts";
import { From, has, needsOf, nextOf, skillsOf, stepOf, type Known, type Step } from "../game/skills.ts";
import type { Session } from "../game/session.ts";
import { itemRow, number, part, skillBook, skillRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { choose, type FightChoice } from "./forFight.ts";
import { button, panel, tabs } from "./frame.ts";
import { hint } from "./hover.ts";
import { skillTip } from "./tips.ts";

const TABS: readonly (readonly [name: string, from: readonly number[], empty: string])[] = [
  ["Chủ động", [From.active], "Chưa có chiêu nào."], ["Bị động", [From.passive], "Chưa có kỹ năng bị động nào."], ["Luyện", [From.training], "Kỹ năng luyện mở từ cấp 45."],
  ["Bang hội", [From.guild], "Chưa có kỹ năng bang hội nào."], ["Khác", [From.marriage, From.artifact, From.life], "Chưa học kỹ năng hôn nhân, thần khí hay kỹ năng sống nào."],
];
const codeOf = ({ family }: Known): number => family[2][0]![0];

export class SkillPanel {
  private box: HTMLElement | undefined;
  private readonly lists = TABS.map(() => make("div", "skill-list"));
  private readonly about = make("div", "skill-about");
  private chosen = 0;
  private tab = 0;
  private busy = false;
  private choice: FightChoice<number> | undefined;
  private turn = 0;
  private readonly draw = (): void => void this.redraw().catch((error: unknown) => this.tell(wordsOf(error)));

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    this.tab = 0;
    const heads = tabs(TABS.map(([name], index) => ({ name, body: this.lists[index]!, shown: () => { this.tab = index; this.chosen = 0; this.draw(); } })));
    this.box = panel("Kỹ năng", () => this.close(), make("div", "skill-body", make("div", "skill-side", heads), this.about));
    this.box.classList.add("skills-window", "window");
    this.box.classList.toggle("in-fight", this.choice !== undefined);
    this.ui.append(this.box);
    for (const changed of this.sources()) changed.add(this.draw);
    this.draw();
    this.box.querySelector<HTMLElement>(".close")!.focus({ preventScroll: true });
  }
  close(): void {
    this.turn += 1;
    for (const changed of this.sources()) changed.delete(this.draw);
    this.box?.remove();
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

  private async redraw(): Promise<void> {
    const turn = ++this.turn;
    const { self, learned } = this.session;
    const [, from, empty] = TABS[this.tab]!;
    const all = skillsOf(await skillBook(numberOf(self, "classId")), learned, self).filter(({ family }) => from.includes(family[0]));
    const one = all.find((known) => codeOf(known) === this.chosen) ?? all[0];
    const lines = await Promise.all(all.map((known) => this.line(known, known === one)));
    const about = one ? await this.explain(one) : [];
    if (turn !== this.turn) return;
    this.chosen = one ? codeOf(one) : 0;
    const list = this.lists[this.tab]!;
    const focused = list.contains(document.activeElement);
    list.replaceChildren(...(lines.length > 0 ? lines : [make("p", "soft", empty)]));
    if (focused) list.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
    this.about.replaceChildren(...about);
  }
  private async line(known: Known, current: boolean): Promise<HTMLElement> {
    const [id, level] = stepOf(known);
    const [name, icon] = (await skillRow(id)) ?? [`Kỹ năng ${id}`, ""];
    const words = has(known) ? `Cấp ${known.at + 1} / ${known.family[2].length}` : `Chưa học · cần cấp ${level}`;
    const line = make("button", has(known) ? "skill-line" : "skill-line unknown", this.icon(icon, 40), make("span", "", make("b", "", name), make("small", "", words)));
    line.type = "button";
    line.ariaCurrent = String(current);
    if (this.choice?.why(id)) line.classList.add("unknown");
    line.addEventListener("click", () => { if (this.choice) return choose(this.choice, id, this.tell); this.chosen = codeOf(known); this.draw(); });
    return hint(line, () => skillTip(id));
  }
  private icon(path: string, size: number): HTMLElement {
    return path ? Object.assign(make("img"), { src: `/art/icons/${path}`, alt: "", width: size, height: size }) : make("i", "no-icon");
  }

  private async explain(known: Known): Promise<readonly HTMLElement[]> {
    const step = stepOf(known);
    const [name, icon, , , mana] = (await skillRow(step[0])) ?? [`Kỹ năng ${step[0]}`, "", 0, 0, 0];
    /** Below 1 it is a share of all mana. */
    const cost = mana >= 1 ? `Cần ${number.format(mana)} MP` : mana > 0 ? `Cần ${Math.round(mana * 100)}% MP` : "";
    const facts = [has(known) ? `Cấp ${known.at + 1}` : "Chưa học", ...(cost ? [cost] : [])].join(" · ");
    const next = nextOf(known);
    return [make("div", "skill-who", this.icon(icon, 52), make("div", "", make("h3", "", name), make("p", "", facts))), make("p", "well", step[6] || "Chưa có mô tả."),
      ...(this.choice ? [] : next ? [await this.price(known, next)] : [make("p", "soft", "Đã đạt cấp cao nhất.")])];
  }
  private async price(known: Known, next: Step): Promise<HTMLElement> {
    const { self, things } = this.session;
    const [from, book] = known.family;
    const needs = needsOf(next, self);
    const lines = needs.map(({ name, amount, met }) => this.need(name, number.format(amount), met));
    const byBook = !has(known) && (from === From.active || from === From.passive);
    const owned = byBook ? [...lying(things, Places.bag).values()].find(({ equipment, template }) => !equipment && template === book) : undefined;
    if (byBook) lines.push(this.need("Sách", book ? (await itemRow(false, book))?.[0] ?? "Sách kỹ năng" : "Chưa có trong game", owned !== undefined));
    const ready = needs.every(({ met }) => met) && (!byBook || owned !== undefined);
    const press = button(has(known) ? "Nâng cấp" : "Học", "main", () => {
      this.busy = true;
      press.disabled = true;
      const asked = owned ? this.session.use(owned.id, 1, false) : this.session.learnSkill(next[0], from, has(known));
      asked.catch((error: unknown) => this.tell(wordsOf(error))).finally(() => { this.busy = false; this.draw(); });
    });
    press.disabled = !ready || this.busy;
    const title = has(known) ? `Lên cấp ${known.at + 2}` : "Để học";
    return part(title, ...(has(known) && next[6] ? [make("p", "soft", next[6])] : []), ...lines, make("div", "row", press));
  }
  private need(name: string, words: string, met: boolean): HTMLElement {
    return make("p", met ? "need" : "need lacking", make("span", "", name), make("b", "", `${words}${met ? "" : " (chưa đủ)"}`));
  }
}
