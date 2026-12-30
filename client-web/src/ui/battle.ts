/** The orders of a fight in the places of the original: a column at the right edge, the countdown in the middle, and a small window beside the column for skills, medicine and pets. */
import "./battle.css";
import type { Looked, Report } from "../world/arena.ts";
import { every } from "../clock.ts";
import { alertBox, standQuestion } from "./question.ts";
import { make } from "./dom.ts";
import { askBox } from "./ask.ts";
import { line, press as pressAt } from "./exact.ts";
import { button, tabs } from "./frame.ts";
import { hint, type Tell } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

export type Plain = "attack" | "defend" | "item" | "pet" | "catch" | "escape";
export type Command = Plain | "skill" | "position";
export interface Turn { readonly who: string; readonly hero: boolean }
/** A skill, a medicine or a pet in the small window. */
export interface BarEvents { command(name: Command): void; auto(on: boolean): void; report(): readonly Side[] }
export interface OwnState { readonly picture: string; readonly name: string; readonly tell: () => Promise<HTMLElement> }
export interface Mark { readonly name: string; readonly picture: string | undefined; readonly rounds: number | undefined; readonly tell: Tell }
export interface Line extends Report { readonly face: string | undefined; readonly marks: readonly Mark[] }
export interface Side { readonly name: string; readonly lines: readonly Line[] }

const COMMANDS: readonly (readonly [Command, string])[] = [
  ["attack", "Tấn công"], ["defend", "Phòng ngự"], ["skill", "Kỹ năng"], ["catch", "Bắt"], ["pet", "Pet"], ["position", "Vị trí"], ["item", "Vật phẩm"], ["escape", "Bỏ chạy"],
];
/** The column of the pet has an order of its own. */
const PET_ORDER: readonly Command[] = ["attack", "defend", "skill", "item", "position", "escape"];
const HERO_ONLY: ReadonlySet<Command> = new Set(["catch", "pet"]);
/** The windows of the original, in its dots: BattleInfoCanvas.as and AutoBattleCanvas.as. */
const REPORT = { width: 550, height: 450 };
const AUTO = { width: 234, height: 121 };
const COLUMNS = { front: 35, back: 290 } as const;
const [ROW_TOP, ROW_STEP] = [55, 60];
/** How the rows of places stand below each other in the window "Thông tin", from the far one to the near one. */
const ROWS = [3, 1, 0, 2, 4] as const;
const LAST_SECONDS = 9;
const LOOK_GAP = 14;

function word(words: string, press: () => void): HTMLButtonElement {
  const element = make("button", "word-btn", words);
  element.type = "button";
  element.addEventListener("click", press);
  return element;
}
/** A thin bar with its numbers below it. */
const measure = (kind: string, now: number, most: number): HTMLElement => {
  const fill = make("i");
  fill.style.scale = `${most > 0 ? Math.min(1, now / most) : 0} 1`;
  return make("p", `measure ${kind}`, `${kind.toUpperCase()}:`, make("span", "", fill), make("small", "", `${Math.floor(now)}/${Math.floor(most)}`));
};

export class BattleBar {
  private readonly clock = make("output", "clock");
  private readonly hint = make("p", "fight-hint");
  private readonly head = make("h2", "", "Nhân vật");
  private readonly looked = make("div", "looked");
  private readonly own = make("div", "own-states");
  private readonly buttons = new Map<Command, HTMLButtonElement>();
  private readonly orders = make("div", "orders");
  private readonly auto: HTMLButtonElement;
  private readonly element: HTMLElement;
  private isHero = false;
  private readonly autoBox: HTMLElement;
  private readonly rounds = line("", [10, 45, 214, 20], { align: "center" });
  private report: HTMLElement | undefined;

  constructor(private readonly ui: HTMLElement, events: BarEvents) {
    for (const [name, words] of COMMANDS) this.buttons.set(name, word(words, () => (name === "escape" && this.isHero ? askBox(ui, "Bỏ chạy", "Xác nhận bỏ chạy?", () => events.command(name)) : events.command(name))));
    this.auto = word("Auto", () => events.auto(true));
    const stop = (): void => events.auto(false);
    this.autoBox = originalWindow("Auto", AUTO, stop, this.rounds, pressAt("Kết thúc auto", [66, 80, 102, 25], "plain", stop));
    this.autoBox.classList.add("in-fight", "auto-now");
    this.hint.role = "status";
    this.element = make("section", "battle-bar", make("div", "orders-place", this.orders), word("Thông tin", () => this.tellReport(() => events.report())));
    this.orders.append(this.head, ...this.buttons.values(), this.auto);
    this.element.ariaLabel = "Lệnh chiến đấu";
    this.looked.hidden = true;
    ui.append(this.clock, this.hint, this.own, this.looked, this.element, this.autoBox);
    this.setAuto(false, 0);
    this.rest();
  }

  /** A key does the same as the button, while the button is there. */
  press(name: Command): void { const element = this.buttons.get(name)!; if (!element.hidden) element.click(); }
  /** While the character fights by itself a small window of the original stands in the corner, and its button ends that. */
  setAuto(on: boolean, rounds: number): void {
    this.autoBox.hidden = !on;
    this.rounds.textContent = `Auto hiện tại còn lại ${rounds} lượt.`;
  }
  turn({ hero }: Turn): void {
    this.isHero = hero;
    this.auto.hidden = !hero;
    this.orders.classList.remove("none");
    this.orders.classList.toggle("low", !hero);
    this.orders.append(...(hero ? COMMANDS.map(([name]) => name) : PET_ORDER).map((name) => this.buttons.get(name)!), this.auto);
    this.head.hidden = false;
    this.head.textContent = hero ? "Nhân vật" : "Pet";
    this.hint.textContent = "";
    for (const [name, element] of this.buttons) element.hidden = !hero && HERO_ONLY.has(name);
    this.light("attack");
  }
  /** The chosen order is orange. */
  private light(name: Command | undefined): void { for (const [other, element] of this.buttons) element.ariaPressed = String(other === name); }
  ask(name: Command, words: string): void {
    this.light(name);
    this.hint.textContent = words;
  }
  /** While the round is played the orders are away, as in the original. */
  rest(): void {
    this.hint.textContent = "";
    this.light(undefined);
    this.head.hidden = true;
    this.orders.classList.add("low", "none");
    this.auto.hidden = true;
    for (const element of this.buttons.values()) element.hidden = true;
    this.time(undefined);
    this.ui.querySelector(":scope > .question")?.remove();
  }
  /** The states of the player at the upper edge, as in the original. */
  states(all: readonly OwnState[]): void { this.own.replaceChildren(...all.map(({ picture, name, tell }) => hint(Object.assign(make("img"), { src: picture, alt: name, width: 32, height: 32 }), tell))); }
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
    const rows = [["hp", hp, about.hpMax], ["mp", mp, about.mpMax], ...(about.spMax > 1 ? [["sp", sp, about.spMax] as const] : [])] as const;
    this.looked.replaceChildren(make("b", "", `Cấp: ${about.level}`), make("b", "", about.strong ? "Mạnh" : about.boss ? "Boss" : ""), ...rows.map(([kind, now, most]) => measure(kind, now, most)));
    const [width, height] = [this.looked.offsetWidth, this.looked.offsetHeight];
    this.looked.style.translate = `${Math.max(4, Math.min(innerWidth - width - 4, x - width / 2))}px ${Math.min(innerHeight - height - 4, y + LOOK_GAP)}px`;
  }
  /** The places as in the original: the front row left, the back row right. Without the outer places the rest moves up. */
  private side(lines: readonly Line[]): HTMLElement {
    const standing = (row: number, front: boolean): Line | undefined => lines.find(({ about }) => about.place % 10 === row + (front ? 5 : 0));
    const empty = (row: number): boolean => !standing(row, true) && !standing(row, false);
    const rows = ROWS.slice(!empty(3) ? 0 : !empty(1) ? 1 : 2);
    const placed = (index: number, line: Line | undefined, left: number): readonly HTMLElement[] => (line ? [at(this.lineOf(line), left, ROW_TOP + index * ROW_STEP, 215, 50)] : []);
    return make("div", "fighter-places", at(make("b", "row-name", "Hàng trước"), 54, 25, 90, 24), at(make("b", "row-name", "Hàng sau"), 307, 25, 90, 24), ...rows.flatMap((row, index) => [...placed(index, standing(row, true), COLUMNS.front), ...placed(index, standing(row, false), COLUMNS.back)]));
  }
  private lineOf({ about, hp, face, marks }: Line): HTMLElement {
    const picture = make("img", "face");
    picture.alt = "";
    if (face) picture.src = face;
    const icons = marks.map(({ name, picture: from, rounds, tell }) => hint(make("span", "", from ? Object.assign(make("img"), { src: from, alt: name }) : make("small", "", name), ...(rounds === undefined ? [] : [make("b", "", String(rounds))])), tell));
    const line = make("div", `fighter-line${hp > 0 ? "" : " fallen"}`, picture, make("b", about.strong ? "strong" : about.boss ? "boss" : "", about.name), make("p", "marks", ...icons));
    return line;
  }
  private tellReport(read: () => readonly Side[]): void {
    const open = this.report;
    this.report = undefined;
    dropWindow(open);
    if (open) return;
    const bodies = read().map(({ name, lines }) => ({ name, body: at(make("div", "well fighter-list", this.side(lines)), 5, 55, 540, 375) }));
    const again = pressAt("Làm Mới", [427, 31, 78, 23], "plain", () => read().forEach(({ lines }, index) => bodies[index]!.body.replaceChildren(this.side(lines))));
    this.report = originalWindow("Thông tin", REPORT, () => { dropWindow(this.report); this.report = undefined; }, tabs(bodies), again);
    this.report.classList.add("fight-report", "in-fight");
    showWindow(this.ui, this.report);
    this.report.querySelector<HTMLElement>(".close")!.focus({ preventScroll: true });
  }
  remove(): void {
    dropWindow(this.report);
    for (const element of [this.element, this.clock, this.hint, this.own, this.looked, this.autoBox]) element.remove();
  }
}

/** The original waits this long, then the character goes to the safe place by itself. */
const TIME_TO_RISE = 20;
/** In gold. The server takes it. */
const STAND_IN_PRICE = 18;
/** A question that answers itself with "leave" when the time is over, and that cannot be put aside. */
function askInTime(ui: HTMLElement, words: readonly string[], yes: string, no: string, agree: () => void, leave: () => void): void {
  const close = (then: () => void) => (): void => { stop(); box.remove(); then(); };
  let left = TIME_TO_RISE;
  const clock = make("p", "clock");
  const tell = (): void => { clock.textContent = `(${left} giây sau sẽ về nơi an toàn)`; };
  const accept = button(yes, "plain", close(agree));
  const box = alertBox("Tử vong", words.join("\n"), [accept, button(no, "plain", close(leave))], close(leave));
  const stop = every(() => { left -= 1; if (left > 0) tell(); else close(leave)(); }, 1000);
  tell();
  box.querySelector("p")!.after(clock);
  box.classList.replace("question", "revive");
  standQuestion(ui, box, accept);
}
/** After a defeat, as in the original: stand up here with a Hình Nhân, bought after a second question when the bag has none, or go back to the safe place. */
export function askRevive(ui: HTMLElement, standIns: () => number, revive: () => void, leave: () => void): void {
  const buy = (): void => askInTime(ui, [`Trong túi không có Hình Nhân. Xác nhận mua Hình Nhân giá ${STAND_IN_PRICE} vàng để hồi sinh tại chỗ?`], "Mua", "Không", revive, leave);
  askInTime(ui, ["Bạn đã tử vong.", `Nhấn OK để dùng Hình Nhân trong túi đồ và hồi sinh tại chỗ (nếu trong túi không có thì mua với giá ${STAND_IN_PRICE} vàng).`, "Nhấn Về để chuyển đến khu vực an toàn."], "OK", "Về",
    () => (standIns() > 0 ? revive() : buy()), leave);
}
