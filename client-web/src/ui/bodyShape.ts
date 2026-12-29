/** The shape of a body between the places of worn gear, as in the original: the colour is the element, it fills from the feet with every piece that has it, and it glows once all souls are awake. */
import "./bodyShape.css";
import type { Dict } from "../game/battle.ts";
import { bodyElement } from "../game/element.ts";
import { make } from "./dom.ts";
import { hint } from "./hover.ts";
import { at } from "./original.ts";

const [WIDTH, TALL] = [80, 175];
export function bodyShape(self: Dict, left: number, top: number): HTMLElement {
  const { element, pieces, full, words } = bodyElement(self);
  const parts = element > 0 ? ["base", "fill", ...(full ? ["glow"] : [])].map((part) => make("i", part)) : [];
  const shape = hint(at(make("div", "body-shape", ...parts), left, top, WIDTH, TALL), words);
  shape.style.setProperty("--column", String(Math.max(0, element - 1)));
  shape.style.setProperty("--pieces", String(pieces));
  return shape;
}
