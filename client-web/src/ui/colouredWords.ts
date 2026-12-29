/** Words that keep the colours of the original: {#FF0000|words}. */
import { make } from "./dom.ts";
import { at } from "./original.ts";
import type { Spot } from "./exact.ts";

export const coloured = (words: string): readonly (Node | string)[] => words.split(/(\{#\w{6}\|[^}]*\})/).map((part) => {
  const [, colour, inside] = /^\{(#\w{6})\|([^}]*)\}$/.exec(part) ?? [];
  if (!colour) return part;
  const one = make("span", "", inside!);
  one.style.color = colour;
  return one;
});
/** The help of the original stands open in a box of its own above the places. */
export const guideBox = (words: string, [left, top, width, height]: Spot): HTMLElement =>
  at(make("div", "area work-guide", make("div", "scroll", ...coloured(words))), left, top, width, height);
