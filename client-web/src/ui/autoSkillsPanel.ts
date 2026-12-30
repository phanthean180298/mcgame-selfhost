/** The skills of the automatic fight, one after the other, for the character and its pet. They count in every automatic fight, with or without the assistant for quests. */
import "./autoPanel.css";
import type { Auto } from "../auto.ts";
import type { Session } from "../game/session.ts";
import { MOST_SKILLS, NO_SKILLS, type Row, type Skills } from "../game/tactics.ts";
import { make } from "./dom.ts";
import { button } from "./frame.ts";
import { dropWindow, originalWindow, showWindow } from "./original.ts";

const SIZE = { width: 330, height: 400 };
const ROWS: readonly (readonly [row: Row, name: string, none: string])[] = [["hero", "Kỹ năng của nhân vật", "Nhân vật chưa có kỹ năng dùng trong trận."], ["pet", "Kỹ năng của pet", "Pet ra trận chưa có kỹ năng dùng trong trận."]];
/** Every character has skills of its own. */
const keyOf = (me: string): string => `auto-skills-${me}`;
function kept(me: string): Skills {
  try {
    const { hero, pet } = JSON.parse(localStorage.getItem(keyOf(me)) ?? "{}") as Partial<Skills>;
    return { hero: hero ?? [], pet: pet ?? [] };
  } catch { return NO_SKILLS; }
}

export class AutoSkillsPanel {
  private box: HTMLElement | undefined;
  private skills: Skills;
  private readonly body = make("div", "auto-fights scroll");
  private readonly draw = (): void => { this.body.replaceChildren(make("p", "soft", "Bấm kỹ năng theo thứ tự muốn dùng, bấm lại để bỏ. Thiếu MP hoặc SP thì dùng kỹ năng kế tiếp. Không chọn thì đánh theo bảng Tự động chiến đấu."), button("Bảng Tự động chiến đấu", "plain", this.fightSettings), ...ROWS.map((row) => this.skillRow(...row))); };

  constructor(private readonly auto: Auto, private readonly session: Session, private readonly ui: HTMLElement, private readonly fightSettings: () => void) {
    this.skills = kept(auto.me);
    auto.useSkills(this.skills);
  }
  toggle(): void {
    if (this.box) return this.close();
    this.box = originalWindow("Auto trong trận", SIZE, () => this.close(), this.body);
    this.box.classList.add("auto-order");
    this.session.petsChanged.add(this.draw);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    this.session.petsChanged.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private choose(row: Row, order: readonly number[]): void {
    this.skills = { ...this.skills, [row]: order };
    localStorage.setItem(keyOf(this.auto.me), JSON.stringify(this.skills));
    this.auto.useSkills(this.skills);
    this.draw();
  }
  private skillRow(row: Row, name: string, none: string): HTMLElement {
    const known = this.auto.skills(row);
    /** Skills that are gone, as after another pet came, give their number back. */
    const order = this.skills[row].filter((id) => known.some((skill) => skill.id === id));
    const boxes = known.map(({ id, name: words, icon }) => {
      const at = order.indexOf(id);
      const box = make("button", "auto-skill", ...(icon ? [Object.assign(make("img"), { src: icon, alt: "" })] : [make("span", "", words.slice(0, 2))]), ...(at < 0 ? [] : [make("b", "", String(at + 1))]));
      Object.assign(box, { type: "button", title: words, ariaLabel: at < 0 ? words : `${words}, thứ ${at + 1}`, ariaPressed: String(at >= 0) });
      box.addEventListener("click", () => this.choose(row, at >= 0 ? order.filter((other) => other !== id) : [...order, id].slice(0, MOST_SKILLS)));
      return box;
    });
    return make("section", "", make("h3", "", name), boxes.length > 0 ? make("div", "auto-skills", ...boxes) : make("p", "soft", none));
  }
}
