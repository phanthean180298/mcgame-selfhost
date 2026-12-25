/** The skills a pet can use in this turn, in a small panel beside its orders. Passive skills are left out: only the pet window shows them. */
import type { Skill } from "../game/battle.ts";
import { make } from "./dom.ts";
import { choose, type FightChoice } from "./forFight.ts";
import { panel } from "./frame.ts";
import { hint } from "./hover.ts";
import { skillTip } from "./tips.ts";

/** Below 1 it is a share of all points. */
const points = (cost: number, name: string): string => (cost <= 0 ? "" : cost < 1 ? `${Math.round(cost * 100)}% ${name}` : `${cost} ${name}`);

export class PetOrders {
  private box: HTMLElement | undefined;
  private choice: FightChoice<number> | undefined;
  constructor(private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  serveFight(choice: FightChoice<number>, skills: readonly Skill[]): void {
    this.leaveFight();
    if (skills.length === 0) {
      this.tell("Pet này chưa có chiêu chủ động nào.");
      return choice.away();
    }
    this.choice = choice;
    this.box = panel("Chiêu pet", () => this.close(), make("div", "pet-orders-list", ...skills.map((skill) => this.line(skill, choice))));
    this.box.classList.add("pet-orders", "in-fight");
    this.ui.append(this.box);
  }
  leaveFight(): void {
    this.choice = undefined;
    this.box?.remove();
    this.box = undefined;
  }
  /** Closed by the player, without a choice. */
  private close(): void {
    const { choice } = this;
    this.leaveFight();
    choice?.away();
  }
  private line({ id, name, icon, mp, sp }: Skill, choice: FightChoice<number>): HTMLElement {
    const cost = [points(mp, "MP"), points(sp, "SP")].filter(Boolean).join(" · ");
    const press = make("button", "pet-order", ...(icon ? [Object.assign(make("img"), { src: icon, alt: "", width: 34, height: 34 })] : [make("i")]), make("span", "", make("b", "", name), ...(cost ? [make("small", "", cost)] : [])));
    press.type = "button";
    press.classList.toggle("barred", choice.why(id) !== undefined);
    press.addEventListener("click", () => choose(choice, id, this.tell));
    return hint(press, () => skillTip(id, true));
  }
}
