/** What the windows of the group search share: the list of goals under its kind, and a time or a range of two numbers. */
import { GOALS, KINDS, type Goal } from "../game/recruit.ts";
import { at, make } from "./dom.ts";
import { line, stepper, type Spot } from "./exact.ts";

export interface GoalPick { readonly parts: readonly HTMLElement[]; readonly kind: () => number; readonly goal: () => Goal | undefined; enable(on: boolean): void }
/** The original takes the choice back when the chosen goal is pressed again. */
export function goalPick(head: Spot, body: Spot, chosen: (goal: Goal | undefined) => void): GoalPick {
  let now: Goal | undefined;
  const kinds = at(make("select", "", ...KINDS.map(([id, name]) => Object.assign(make("option", "", name), { value: String(id) }))), ...head);
  kinds.ariaLabel = "Thể loại";
  const list = at(make("div", "recruit-goals scroll"), ...body);
  const choose = (goal: Goal | undefined): void => { now = goal; chosen(goal); draw(); };
  const draw = (): void => list.replaceChildren(...GOALS.filter(({ kind }) => kind === Number(kinds.value)).map((goal) => {
    const element = make("button", "leaf", goal.name);
    Object.assign(element, { type: "button", ariaPressed: String(goal === now), title: `Từ cấp ${goal.level}` });
    element.addEventListener("click", () => choose(goal === now ? undefined : goal));
    return element;
  }));
  kinds.addEventListener("change", () => choose(undefined));
  draw();
  return { parts: [kinds, list], kind: () => Number(kinds.value), goal: () => now, enable: (on) => { kinds.disabled = !on; list.classList.toggle("off", !on); list.inert = !on; } };
}
export interface Pair { readonly parts: readonly HTMLElement[]; readonly values: () => readonly [number, number]; set(first: number, second: number): void }
export function numbers(first: Spot, second: Spot, names: readonly [string, string], most: readonly [number, number], start: readonly [number, number]): Pair {
  const values: [number, number] = [...start];
  const boxes = ([first, second] as const).map((spot, index) => stepper(spot, names[index]!, values[index]!, most[index]!, (value) => { values[index] = value; }));
  return { parts: boxes, values: () => [values[0], values[1]], set: (one, two) => { [one, two].forEach((value, index) => { values[index] = value; boxes[index]!.querySelector("input")!.value = String(value); }); } };
}
export const timePick = (left: number, right: number, top: number, width: number, start: Date): Pair => {
  const pair = numbers([left, top, width, 22], [right, top, width, 22], ["Giờ", "Phút"], [23, 59], [start.getHours(), start.getMinutes()]);
  return { ...pair, parts: [...pair.parts, line("giờ", [left + width + 2, top + 1, 34, 20]), line("phút", [right + width + 1, top + 1, 34, 20], { size: 11 })] };
};
