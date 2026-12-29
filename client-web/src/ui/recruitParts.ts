/** What the windows of the group search share: the list of goals under its kind, and a time or a range of two numbers. */
import { GOALS, KINDS, type Goal } from "../game/recruit.ts";
import { choiceInput } from "./ask.ts";
import { at, make } from "./dom.ts";
import { line, stepper, type Spot } from "./exact.ts";
import { Grid } from "./grid.ts";

/** The scroll bar beside the names. */
const BAR = 14;
export interface GoalPick { readonly view: HTMLFieldSetElement; readonly kind: () => number; readonly goal: () => Goal | undefined }
/** Nothing is listed until a kind is chosen, and a press on the chosen goal takes the choice back, as in the original. */
export function goalPick(head: Spot, [left, top, width, height]: Spot, chosen: (goal: Goal) => void = () => undefined): GoalPick {
  let now: Goal | undefined;
  const kinds = at(choiceInput("Thể loại", [["0", ""], ...KINDS.map(([id, name]) => [String(id), name] as const)]), ...head);
  const shown = (): readonly Goal[] => GOALS.filter(({ kind }) => kind === Number(kinds.value));
  const list: Grid = new Grid("Mục tiêu", [left + 1, top + 1, width - 2, height - 2], [["", width - 4 - BAR]], () => {
    const goal = shown().find(({ id }) => String(id) === list.chosen);
    now = goal === now ? undefined : goal;
    if (now) chosen(now);
    draw();
  });
  const draw = (): void => {
    list.chosen = now ? String(now.id) : "";
    list.fill(shown().map(({ id, name }) => ({ id: String(id), cells: [name] })));
  };
  kinds.addEventListener("change", () => { now = undefined; draw(); });
  draw();
  return { view: make("fieldset", "fields", kinds, at(make("div", "outline"), left, top, width, height), list.element), kind: () => Number(kinds.value), goal: () => now };
}
export interface Pair { readonly parts: readonly HTMLElement[]; readonly values: () => readonly [number, number]; set(first: number, second: number): void }
export function numbers(first: Spot, second: Spot, names: readonly [string, string], most: readonly [number, number], start: readonly [number, number]): Pair {
  let values = start;
  const boxes = ([first, second] as const).map((spot, index) => stepper(spot, names[index]!, start[index]!, most[index]!, (value) => { values = index === 0 ? [value, values[1]] : [values[0], value]; }));
  return { parts: boxes, values: () => values, set: (one, two) => { values = [one, two]; boxes.forEach((box, index) => { box.querySelector("input")!.value = String(values[index]); }); } };
}
export const timePick = (left: number, right: number, top: number, width: number, start: Date): Pair => {
  const pair = numbers([left, top, width, 22], [right, top, width, 22], ["Giờ", "Phút"], [23, 59], [start.getHours(), start.getMinutes()]);
  return { ...pair, parts: [...pair.parts, line("giờ", [left + width, top + 1, 30, 20]), line("phút", [right + width, top + 1, 30, 20])] };
};
