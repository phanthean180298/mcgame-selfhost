/** Words and buttons exactly where the original has them. Words too long for their place are drawn smaller instead of being cut. */
import "./exact.css";
import { coloured } from "./colouredWords.ts";
import { make } from "./dom.ts";
import { FACE } from "./face.ts";
import { button, slot, type ButtonKind, type Item } from "./frame.ts";
import { at } from "./original.ts";

/** Left, top, width and height, in dots of the original. */
export type Spot = readonly [left: number, top: number, width: number, height: number];
export interface Look { readonly size?: number; readonly color?: string; readonly align?: "left" | "center" | "right"; readonly tag?: "p" | "h3" | "b" | "span"; readonly bold?: boolean; readonly spaced?: boolean }
const SIZE = 12;
/** The titles of the original stand this many dots further apart. */
const SPACING = 2;
const LEAST = 7;
/** The empty rim of a text of the original at the left and at the right together. */
const RIM = 4;
const MEASURE = 100;

let pen: CanvasRenderingContext2D | null | undefined;
export const fitting = (size: number, wide: number, place: number, least = LEAST): number => (wide <= 0 ? size : Math.max(least, Math.min(size, Math.floor((size * place * 10) / wide) / 10)));
function fit(words: string, size: number, place: number, weight = 400, least = LEAST): number {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return size;
  pen.font = `${weight} ${MEASURE}px ${FACE}`;
  const wide = Math.max(0, ...words.split("\n").map((line) => pen!.measureText(line).width));
  return fitting(size, (wide * size) / MEASURE, place - RIM, least);
}
export function fill(element: HTMLElement, words: string, width: number, size = SIZE, weight = 400, least = LEAST): void {
  element.textContent = words;
  element.style.fontSize = `${fit(words, size, width, weight, least)}px`;
}
/** Words smaller than this are hard to read, so a button puts them on two lines when that makes them larger. */
const SMALL = 9;
const HALVES_RIM = 4;
function fillButton(element: HTMLElement, words: string, width: number, height: number, size: number): void {
  const one = fit(words, size, width);
  const longer = (split: string): number => Math.max(...split.split("\n").map(({ length }) => length));
  const halves = [...words.matchAll(/ /g)].map(({ index }) => `${words.slice(0, index)}\n${words.slice(index + 1)}`).toSorted((a, b) => longer(a) - longer(b))[0] ?? words;
  const two = halves === words ? 0 : Math.min(fit(halves, size, width), (height - HALVES_RIM) / 2);
  const isSplit = one < SMALL && two > one;
  element.textContent = isSplit ? halves : words;
  element.style.fontSize = `${isSplit ? two : one}px`;
  element.classList.toggle("halves", isSplit);
}
/** One line of words. */
export function line(words: string, [left, top, width, height]: Spot, { size = SIZE, color, align = "left", tag = "span", bold = false, spaced = false }: Look = {}): HTMLElement {
  const element = at(make(tag, `line ${align}${bold ? " bold" : ""}${spaced ? " spaced" : ""}`), left, top, width, height);
  if (color) element.style.color = color;
  fill(element, words, width - (spaced ? words.length * SPACING : 0), size, bold ? 700 : 400);
  return element;
}
/** Words over several lines. */
export function lines(words: string, [left, top, width, height]: Spot, color?: string): HTMLElement {
  const element = at(make("p", "lines", ...coloured(words)), left, top, width, height);
  if (color) element.style.color = color;
  return element;
}
/** Words of any length in a frame. They roll when there are more than fit. */
export function told(inside: string | HTMLElement, spot: Spot): HTMLElement {
  const words = typeof inside === "string" ? make("p", "", ...coloured(inside)) : inside;
  words.classList.add("scroll");
  return at(make("div", "area told", words), ...spot);
}
export function press(words: string, [left, top, width, height]: Spot, kind: ButtonKind | "stone", done: () => void, size = SIZE): HTMLButtonElement {
  const element = at(button("", kind === "stone" ? "plain" : kind, done), left, top, width, height);
  element.classList.add("exact");
  if (kind === "stone") element.classList.add("stone");
  fillButton(element, words, width, height, size);
  return element;
}
/** Underlined words to press, as the LinkButton of the original. */
export function link(words: string, [left, top, width, height]: Spot, done: () => void, { size = SIZE, color, align = "center", bold = true }: Look = {}): HTMLButtonElement {
  const element = at(make("button", `exact-link ${align}`), left, top, width, height);
  element.type = "button";
  if (color) element.style.color = color;
  if (!bold) element.style.fontWeight = "400";
  fill(element, words, width, size, bold ? 700 : 400);
  element.addEventListener("click", done);
  return element;
}
/** The two flourishes of the original at both ends of a heading (StandardTitle). */
export const flourish = ([left, top, width, height]: Spot): HTMLElement => at(make("i", "flourish"), left, top, width, height);
/** A thin line across, as the HRule of the original. */
export const rule = (left: number, top: number, width: number): HTMLElement => at(make("hr", "rule"), left, top, width, 2);
/** The small golden cross that adds one more. */
export function adder(name: string, left: number, top: number, done: () => void): HTMLButtonElement {
  const element = at(make("button", "add-button"), left, top, 18, 18);
  Object.assign(element, { type: "button", ariaLabel: name });
  element.addEventListener("click", done);
  return element;
}
/** The large golden arrow that turns to the one before or after. */
export function turner(side: "left" | "right", name: string, [left, top, width, height]: Spot, done: () => void): HTMLButtonElement {
  const element = at(make("button", `turner ${side}`), left, top, width, height);
  element.type = "button";
  element.ariaLabel = name;
  element.addEventListener("click", done);
  return element;
}
/** The golden arrows that turn a figure round (BtnLoginTurnLeft, BtnLoginTurnRight). */
export function spinner(side: "left" | "right", spot: Spot, done: () => void): HTMLButtonElement {
  const element = at(make("button", `spinner ${side}`), ...spot);
  Object.assign(element, { type: "button", ariaLabel: side === "left" ? "Xoay trái" : "Xoay phải" });
  element.addEventListener("click", done);
  return element;
}
/** Puts what is there side by side in the middle of a row. */
export function inRow(row: HTMLElement, width: number, all: readonly HTMLElement[], gap = 3): void {
  const wide = all.reduce((sum, { style }) => sum + parseFloat(style.width), gap * (all.length - 1));
  let left = (width - wide) / 2;
  for (const one of all) { one.style.left = `${left}px`; left += parseFloat(one.style.width) + gap; }
  row.replaceChildren(...all);
}
/** One of several, or on and off: the box with its name beside it. */
export function box(words: string, [left, top, width, height]: Spot, isOn: boolean, done: () => void, size = SIZE, color = ""): HTMLButtonElement {
  const element = at(make("button", "tick exact"), left, top, width, height);
  element.style.color = color;
  element.type = "button";
  element.ariaPressed = String(isOn);
  fill(element, words, width - 19, size);
  element.addEventListener("click", done);
  return element;
}
/** A place that shows a number. */
export const shown = ([left, top, width, height]: Spot, align: "left" | "center" = "center"): HTMLElement => at(make("output", `field exact ${align}`), left, top, width, height);
/** A number one types or changes with the two arrows at its right. */
export function stepper([left, top, width, height]: Spot, name: string, value: number, most: number, changed: (value: number) => void, by = 1): HTMLElement {
  const input = Object.assign(make("input"), { type: "number", min: "0", max: String(most), value: String(value), inputMode: "numeric", ariaLabel: name });
  const read = (): number => Math.min(most, Math.max(0, Math.floor((Number(input.value) || 0) / by) * by));
  const arrow = (words: string, step: number): HTMLElement => {
    const element = Object.assign(make("button", step > 0 ? "more" : "less"), { type: "button", ariaLabel: words });
    element.addEventListener("click", () => { input.value = String(Math.min(most, Math.max(0, read() + step))); changed(read()); });
    return element;
  };
  input.addEventListener("input", () => changed(read()));
  input.addEventListener("change", () => { input.value = String(read()); });
  return at(make("div", "stepper", input, arrow(`Thêm ${by}`, by), arrow(`Bớt ${by}`, -by)), left, top, width, height);
}
/** Makes a row of tabs stand where the original has it, each tab as wide as there and all with letters of one size. */
export function tabsAt(row: HTMLElement, left: number, top: number, widths: readonly number[]): HTMLElement {
  row.classList.add("exact");
  const heads = [...row.querySelectorAll<HTMLElement>("button")];
  const size = Math.min(...heads.map((tab, index) => fit(tab.textContent, SIZE, widths[index]!)));
  heads.forEach((tab, index) => {
    tab.style.width = `${widths[index]!}px`;
    tab.style.fontSize = `${size}px`;
  });
  return at(row, left, top);
}
/** The small coins beside a price. Silver of both kinds together has a picture of its own. */
export type Coin = "gold" | "goldBind" | "money" | "moneyBind" | "silver";
export const price = (count: string, left: number, top: number, coin: Coin): readonly HTMLElement[] =>
  [at(make("i", `cash ${coin}`), left, top + 1, 16, 14), line(count, [left + 17, top - 1, 70, 18], { size: 10 })];
/** One thing on sale: its picture, its name in the colour of its worth, and the price below. */
export function goodAt(item: Item, count: string, coin: Coin, left: number, top: number): HTMLElement {
  const name = line(item.name, [36, 2, 83, 18]);
  name.dataset.quality = item.quality;
  return at(make("div", "plate good", at(slot(item), 4, 4, 34, 34), name, ...price(count, 32, 22, coin)), left, top, 120, 41);
}
