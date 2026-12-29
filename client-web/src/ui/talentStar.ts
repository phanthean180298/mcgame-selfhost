/** The five talents of a pet as a shape with five corners, as in the original: what it has inside, what counts in the end around it. */
import type { Talent } from "../game/pets.ts";
import pentagon from "./original/pentagon.webp";

const NS = "http://www.w3.org/2000/svg";
/** The original draws a talent of this size at the rim. */
const FULL = 10_000;
const LEAST = 0.05;
/** The picture of the original is 109 x 108 dots with a ball at every corner; its middle lies a little below that of the box. */
const [RADIUS, LEFT, TOP] = [38, 10, 12] as const;
/** The names of the original lie over the balls: left, bottom and colour. */
const NAMES = [[58, 28, "#ff9a5c"], [103, 64, "#f07bff"], [87, 115, "#ff8a55"], [29, 115, "#6cb8ff"], [13, 63, "#a6f04a"]] as const;
const [MIDDLE, DOWN] = [LEFT + 55, TOP + 57] as const;

function shape(name: string, about: Readonly<Record<string, string | number>>, words = ""): SVGElement {
  const element = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(about)) element.setAttribute(key, String(value));
  element.textContent = words;
  return element;
}
const corner = (index: number, far: number): readonly [number, number] => {
  const turn = ((index * 2) / 5 - 0.5) * Math.PI;
  return [MIDDLE + Math.cos(turn) * far, DOWN + Math.sin(turn) * far];
};
export const shareOf = (value: number): number => Math.min(1, Math.max(LEAST, value / FULL));
const ring = (shares: readonly number[]): string => shares.map((share, index) => corner(index, RADIUS * share).map((at) => at.toFixed(1)).join()).join(" ");

export function talentStar(talents: readonly Talent[]): HTMLElement {
  const picture = shape("svg", { viewBox: "0 0 140 150", width: 140, height: 150, "aria-hidden": "true" });
  picture.append(
    shape("image", { href: pentagon, x: LEFT, y: TOP, width: 109, height: 108 }),
    shape("polygon", { points: ring(talents.map(({ final }) => shareOf(final))), fill: "#8d5cff", "fill-opacity": 0.55, stroke: "#c3a6ff" }),
    shape("polygon", { points: ring(talents.map(({ own }) => shareOf(own))), fill: "#3fe06a", "fill-opacity": 0.75, stroke: "#aef7be" }),
    ...talents.map(({ name }, index) => { const [x, y, fill] = NAMES[index]!; return shape("text", { x, y, fill }, name); }),
  );
  const box = document.createElement("div");
  box.append(picture);
  return box;
}

/** The smaller one inside the tip of a pet: lines instead of a picture, 100 x 103 with a radius of 40 (PentagonCanvas.as). */
export function talentPentagon(talents: readonly Talent[]): HTMLElement {
  const [far, x, y] = [40, 49, 54.5];
  const point = (index: number, share: number): string => { const turn = ((index * 2) / 5 - 0.5) * Math.PI; return `${(x + Math.cos(turn) * far * share).toFixed(1)},${(y + Math.sin(turn) * far * share).toFixed(1)}`; };
  const area = (shares: readonly number[]): string => shares.map((share, index) => point(index, share)).join(" ");
  const picture = shape("svg", { viewBox: "0 0 100 103", width: 100, height: 103, "aria-hidden": "true" });
  const names = [[49, 11, "middle"], [88, 36, "middle"], [78, 98, "middle"], [20, 98, "middle"], [10, 36, "middle"]] as const;
  picture.append(
    shape("polygon", { points: area([1, 1, 1, 1, 1]), fill: "none", stroke: "#3388ff", "stroke-width": 2, "stroke-opacity": 0.9 }),
    ...talents.map((_, index) => shape("path", { d: `M${x},${y}L${point(index, 1)}`, stroke: "#3388ff", "stroke-opacity": 0.6 })),
    shape("polygon", { points: area(talents.map(({ final }) => shareOf(final))), fill: "#6600ff", "fill-opacity": 0.3 }),
    shape("polygon", { points: area(talents.map(({ own }) => shareOf(own))), fill: "#00ff00", "fill-opacity": 0.5 }),
    ...talents.map(({ name }, index) => { const [left, top, anchor] = names[index]!; return shape("text", { x: left, y: top, "text-anchor": anchor, fill: "currentColor", "font-size": 10 }, name); }),
  );
  const box = document.createElement("div");
  box.append(picture);
  return box;
}
