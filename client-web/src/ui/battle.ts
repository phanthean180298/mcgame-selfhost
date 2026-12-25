/** The orders of a fight in the places of the original: a column at the right edge, the countdown in the middle, and a small window beside the column for skills, medicine and pets. */
import "./battle.css";
import type { Looked, Report } from "../world/arena.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { button, panel, slot, tabs, type Quality } from "./frame.ts";
import { hint, type Tell } from "./hover.ts";

export type Plain = "attack" | "defend" | "item" | "pet" | "catch" | "escape";
export type Command = Plain | "skill" | "position";
export interface Turn { readonly who: string; readonly hero: boolean }
/** A skill, a medicine or a pet in the small window. */
export interface Choice { readonly name: string; readonly note: string; readonly picture: string; readonly quality: Quality; readonly count: number; readonly barred: boolean; readonly choose: () => void; readonly tip?: Tell }
export interface BarEvents { command(name: Command): void; auto(on: boolean): void; report(): readonly Side[] }
export interface Line extends Report { readonly effects: readonly string[] }
export interface Side { readonly name: string; readonly lines: readonly Line[] }

const COMMANDS: readonly (readonly [Command, string])[] = [
  ["attack", "Tấn công"], ["defend", "Phòng ngự"], ["skill", "Kỹ năng"], ["catch", "Bắt"], ["pet", "Pet"], ["position", "Vị trí"], ["item", "Vật phẩm"], ["escape", "Bỏ chạy"],
];
const HERO_ONLY: ReadonlySet<Command> = new Set(["catch", "pet"]);
const LAST_SECONDS = 9;
const LOOK_GAP = 14;

function word(words: string, press: () => void): HTMLButtonElement {
  const element = make("button", "word-btn", words);
  element.type = "button";
  element.addEventListener("click", press);
  return element;
}
const meter = (kind: string, now: number, most: number): HTMLElement => {
  const fill = make("i");
  fill.style.scale = `${most > 0 ? Math.min(1, now / most) : 0} 1`;
  return make("p", `meter ${kind}`, fill, make("span", "", `${number.format(now)}/${number.format(most)}`));
};

export class BattleBar {
  private readonly clock = make("output", "clock");
  private readonly hint = make("p", "fight-hint");
  private readonly head = make("h2", "", "Nhân vật");
  private readonly looked = make("div", "looked");
  private readonly buttons = new Map<Command, HTMLButtonElement>();
  private readonly auto: HTMLButtonElement;
  private readonly element: HTMLElement;
  private offered: HTMLElement | undefined;
  private report: HTMLElement | undefined;

  constructor(private readonly ui: HTMLElement, events: BarEvents) {
    for (const [name, words] of COMMANDS) this.buttons.set(name, word(words, () => events.command(name)));
    this.auto = word("Auto", () => events.auto(this.auto.ariaPressed !== "true"));
    this.hint.role = "status";
    this.element = make("section", "battle-bar", make("div", "orders", this.head, ...this.buttons.values(), this.auto), word("Thông tin", () => this.tellReport(events.report())));
    this.element.ariaLabel = "Lệnh chiến đấu";
    this.looked.hidden = true;
    ui.append(this.clock, this.hint, this.looked, this.element);
    this.setAuto(false);
    this.rest();
  }

  setAuto(on: boolean): void { this.auto.ariaPressed = String(on); }
  turn({ who, hero }: Turn): void {
    this.closeOffer();
    this.head.hidden = false;
    this.head.textContent = hero ? "Nhân vật" : "Pet";
    this.hint.textContent = `Lượt của ${who}`;
    for (const [name, element] of this.buttons) element.hidden = !hero && HERO_ONLY.has(name);
    this.light("attack");
  }
  /** The chosen order is orange. */
  private light(name: Command | undefined): void { for (const [other, element] of this.buttons) element.ariaPressed = String(other === name); }
  offer(name: Command, words: string, choices: readonly Choice[], back: () => void): void {
    this.closeOffer();
    this.light(name);
    this.hint.textContent = words;
    const places = choices.map(({ name: what, note, picture, quality, count, barred, choose, tip }) => {
      const place = slot({ name: `${what}, ${note}`, picture, quality, count }, choose);
      place.disabled = barred;
      return hint(make("div", "offer-line", place, make("span", "", what, make("small", "", note))), tip ?? `${what} (${note})`);
    });
    this.offered = panel(COMMANDS.find(([other]) => other === name)![1], back, ...(places.length > 0 ? [make("div", "offer-list", ...places)] : [make("p", "", words)]));
    this.offered.classList.add("offer");
    this.ui.append(this.offered);
    (this.offered.querySelector<HTMLButtonElement>(".slot:enabled") ?? this.offered.querySelector<HTMLElement>(".close"))!.focus({ preventScroll: true });
  }
  private closeOffer(): void {
    this.offered?.remove();
    this.offered = undefined;
  }
  ask(name: Command, words: string): void {
    this.closeOffer();
    this.light(name);
    this.hint.textContent = words;
  }
  /** While the round is played the orders are away, as in the original. Only the automatic button stays. */
  rest(): void {
    this.closeOffer();
    this.hint.textContent = "";
    this.light(undefined);
    this.head.hidden = true;
    for (const element of this.buttons.values()) element.hidden = true;
    this.time(undefined);
  }
  time(seconds: number | undefined): void {
    this.clock.hidden = seconds === undefined;
    this.clock.textContent = String(seconds ?? "");
    this.clock.classList.toggle("last", (seconds ?? 0) <= LAST_SECONDS);
  }
  /** The box below the fighter under the mouse. */
  look(who: Looked | undefined): void {
    this.looked.hidden = !who;
    if (!who) return;
    const { about, hp, mp, sp, x, y } = who;
    this.looked.replaceChildren(make("b", "", `${about.name} · Cấp: ${about.level}${about.strong ? " · Mạnh" : about.boss ? " · Boss" : ""}`), meter("hp", hp, about.hpMax), ...(about.mpMax > 0 ? [meter("mp", mp, about.mpMax)] : []), ...(about.spMax > 1 ? [meter("sp", sp, about.spMax)] : []));
    const [width, height] = [this.looked.offsetWidth, this.looked.offsetHeight];
    this.looked.style.translate = `${Math.max(4, Math.min(innerWidth - width - 4, x - width / 2))}px ${Math.min(innerHeight - height - 4, y + LOOK_GAP)}px`;
  }
  private tellReport(sides: readonly Side[]): void {
    const open = this.report;
    this.report?.remove();
    this.report = undefined;
    if (open) return;
    const line = ({ about, hp, mp, sp, effects }: Line): HTMLElement =>
      make("div", "well fighter-line", make("b", "", `${about.name} · Cấp ${about.level}`), meter("hp", hp, about.hpMax), ...(about.mpMax > 0 ? [meter("mp", mp, about.mpMax)] : []), ...(about.spMax > 0 ? [meter("sp", sp, about.spMax)] : []), make("small", "soft", effects.join(", ") || "Không có hiệu ứng"));
    this.report = panel("Thông tin", () => { this.report?.remove(); this.report = undefined; }, tabs(sides.map(({ name, lines }) => ({ name, body: make("div", "fighter-list", ...lines.map(line)) }))));
    this.report.classList.add("fight-report");
    this.ui.append(this.report);
    this.report.querySelector<HTMLElement>(".close")!.focus({ preventScroll: true });
  }
  remove(): void {
    for (const element of [this.element, this.clock, this.hint, this.looked, this.offered, this.report]) element?.remove();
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
