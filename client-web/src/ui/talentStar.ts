/** The five talents of a pet as a shape with five corners, as in the original: what it has inside, what counts in the end around it. */
import type { Talent } from "../game/pets.ts";
import pentagon from "./original/pentagon.webp";

const NS = "http://www.w3.org/2000/svg";
/** The original draws a talent of this size at the rim. */
const FULL = 10_000;
const LEAST = 0.05;
/** The picture of the original is 109 x 108 dots with a ball at every corner; its middle lies a little below that of the box. */
const [RADIUS, BALLS, LEFT, TOP] = [38, 47, 10, 12] as const;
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
    ...talents.map(({ name }, index) => { const [x, y] = corner(index, BALLS); return shape("text", { x, y: y + 4 }, name); }),
  );
  const box = document.createElement("div");
  box.append(picture);
  return box;
}
