/** Words that keep the colours of the original: {#FF0000|words}. */
import { make } from "./dom.ts";

export const coloured = (words: string): readonly (Node | string)[] => words.split(/(\{#\w{6}\|[^}]*\})/).map((part) => {
  const [, colour, inside] = /^\{(#\w{6})\|([^}]*)\}$/.exec(part) ?? [];
  if (!colour) return part;
  const one = make("span", "", inside!);
  one.style.color = colour;
  return one;
});
