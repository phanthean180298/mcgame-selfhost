/** The orders of a fight: skills and plain actions, the time left, and the choice after a defeat. Plain HTML over the stage. */
import type { Skill } from "../game/battle.ts";
import { make } from "./dom.ts";
import { button, panel, slot, type Quality } from "./frame.ts";
import "./battle.css";

export type Plain = "attack" | "defend" | "item" | "pet" | "catch" | "escape";
export interface Turn { readonly who: string; readonly skills: readonly Skill[]; readonly mana: number; readonly hero: boolean }
/** A medicine or a pet that can be chosen instead of a skill. */
export interface Choice { readonly name: string; readonly note: string; readonly picture: string; readonly quality: Quality; readonly count: number; readonly barred: boolean; readonly choose: () => void }
export interface BarEvents { skill(skill: Skill): void; plain(action: Plain): void; auto(on: boolean): void }

const PLAIN: readonly (readonly [Plain, string])[] = [["attack", "Đánh"], ["defend", "Thủ"], ["item", "Vật phẩm"], ["pet", "Đổi pet"], ["catch", "Bắt pet"], ["escape", "Chạy"]];
const FOR_PETS: ReadonlySet<Plain> = new Set(["attack", "defend", "item"]);
const LAST_SECONDS = 9;

export class BattleBar {
  private readonly clock = make("output", "clock");
  private readonly hint = make("p", "hint");
  private readonly skills = make("div", "skills");
  private readonly actions = make("div", "actions");
  private readonly auto: HTMLButtonElement;
  readonly element: HTMLElement;

  constructor(ui: HTMLElement, private readonly events: BarEvents) {
    this.auto = button("Tự động", "plain", () => {
      const on = this.auto.ariaPressed !== "true";
      this.auto.ariaPressed = String(on);
      events.auto(on);
    });
    this.auto.ariaPressed = "false";
    this.hint.role = "status";
    this.element = make("section", "battle-bar", this.hint, this.skills, make("div", "row", this.actions, this.auto));
    this.element.ariaLabel = "Lệnh chiến đấu";
    ui.append(this.clock, this.element);
    this.rest();
  }

  setAuto(on: boolean): void { this.auto.ariaPressed = String(on); }
  turn({ who, skills, mana, hero }: Turn): void {
    this.hint.textContent = `Lượt của ${who}`;
    this.skills.replaceChildren(...skills.map((skill) => {
      const place = slot({ name: `${skill.name}, tốn ${skill.mp} mana`, picture: skill.icon, quality: "common", count: 1 }, () => this.events.skill(skill));
      place.title = `${skill.name} (${skill.mp} mana)`;
      place.disabled = skill.mp > mana;
      place.append(make("small", "", skill.name));
      place.dataset.skill = String(skill.id);
      return place;
    }));
    this.actions.replaceChildren(...PLAIN.filter(([name]) => hero || FOR_PETS.has(name)).map(([name, words]) => button(words, name === "attack" ? "main" : "plain", () => this.events.plain(name))));
    this.skills.hidden = skills.length === 0;
  }
  /** Puts medicines or pets where the skills stand, with a way back. */
  offer(words: string, choices: readonly Choice[], back: () => void): void {
    this.hint.textContent = words;
    this.skills.hidden = choices.length === 0;
    this.skills.replaceChildren(...choices.map(({ name, note, picture, quality, count, barred, choose }) => {
      const place = slot({ name: `${name}, ${note}`, picture, quality, count }, choose);
      place.title = `${name} (${note})`;
      place.disabled = barred;
      place.append(make("small", "", note));
      return place;
    }));
    this.actions.replaceChildren(button("Quay lại", "plain", back));
    (this.skills.querySelector<HTMLButtonElement>("button:enabled") ?? this.actions.querySelector("button"))?.focus();
  }
  ask(words: string, chosen?: number): void {
    this.hint.textContent = words;
    for (const place of this.skills.children) (place as HTMLElement).ariaPressed = String((place as HTMLElement).dataset.skill === String(chosen));
  }
  /** While the round is played only the automatic button stays. */
  rest(): void {
    this.hint.textContent = "";
    this.skills.hidden = true;
    this.actions.replaceChildren();
    this.time(undefined);
  }
  time(seconds: number | undefined): void {
    this.clock.hidden = seconds === undefined;
    this.clock.textContent = String(seconds ?? "");
    this.clock.classList.toggle("last", (seconds ?? 0) <= LAST_SECONDS);
  }
  remove(): void {
    this.element.remove();
    this.clock.remove();
  }
}

/** After a defeat: stand up here with an item, or go back to the safe place. */
export function askRevive(ui: HTMLElement, revive: () => void, leave: () => void): void {
  const close = (then: () => void) => (): void => { box.remove(); then(); };
  const box = panel("Đã gục ngã", close(leave), make("p", "", "Dùng một Hình Nhân để hồi sinh tại chỗ, hoặc về nơi an toàn."),
    make("div", "row", button("Dùng Hình Nhân", "plain", close(revive)), button("Về nơi an toàn", "main", close(leave))));
  box.classList.add("revive");
  ui.append(box);
  box.querySelector<HTMLButtonElement>(".btn.main")?.focus();
}
