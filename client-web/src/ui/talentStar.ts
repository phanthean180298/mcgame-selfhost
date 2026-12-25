/** The five talents of a pet as a shape with five corners, as in the original: what it has inside, what counts in the end around it. */
import type { Talent } from "../game/pets.ts";

const NS = "http://www.w3.org/2000/svg";
/** The original draws a talent of this size at the rim. */
const FULL = 10_000;
const LEAST = 0.05;
const [RADIUS, LETTERS, MIDDLE] = [48, 60, 70] as const;

function shape(name: string, about: Readonly<Record<string, string | number>>, words = ""): SVGElement {
  const element = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(about)) element.setAttribute(key, String(value));
  element.textContent = words;
  return element;
}
const corner = (index: number, far: number): readonly [number, number] => {
  const turn = ((index * 2) / 5 - 0.5) * Math.PI;
  return [MIDDLE + Math.cos(turn) * far, MIDDLE + 5 + Math.sin(turn) * far];
};
export const shareOf = (value: number): number => Math.min(1, Math.max(LEAST, value / FULL));
const ring = (shares: readonly number[]): string => shares.map((share, index) => corner(index, RADIUS * share).map((at) => at.toFixed(1)).join()).join(" ");

export function talentStar(talents: readonly Talent[]): HTMLElement {
  const picture = shape("svg", { viewBox: "0 0 140 150", width: 140, height: 150, "aria-hidden": "true" });
  picture.append(
    shape("polygon", { points: ring(talents.map(() => 1)), fill: "#0a3a4a", stroke: "#35dceb", "stroke-width": 1.2 }),
    ...talents.map((_, index) => { const [x2, y2] = corner(index, RADIUS); return shape("line", { x1: MIDDLE, y1: MIDDLE + 5, x2, y2, stroke: "#2c7f92", "stroke-width": 0.8 }); }),
    shape("polygon", { points: ring(talents.map(({ final }) => shareOf(final))), fill: "#8d5cff", "fill-opacity": 0.55, stroke: "#c3a6ff" }),
    shape("polygon", { points: ring(talents.map(({ own }) => shareOf(own))), fill: "#3fe06a", "fill-opacity": 0.6, stroke: "#aef7be" }),
    ...talents.map(({ name }, index) => { const [x, y] = corner(index, LETTERS); return shape("text", { x, y: y + 4 }, name); }),
  );
  const box = document.createElement("div");
  box.append(picture);
  return box;
}
