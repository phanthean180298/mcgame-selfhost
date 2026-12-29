/** Words that keep the colours and the bold letters of the original: {#FF0000|words} and {b|words}. */
import { make } from "./dom.ts";

export const coloured = (words: string): readonly (Node | string)[] => words.split(/(\{(?:#\w{6}|b)\|[^}]*\})/).map((part) => {
  const [, colour, inside] = /^\{(#\w{6}|b)\|([^}]*)\}$/.exec(part) ?? [];
  if (!colour) return part;
  if (colour === "b") return make("b", "", inside!);
  const one = make("span", "", inside!);
  one.style.color = colour;
  return one;
});
