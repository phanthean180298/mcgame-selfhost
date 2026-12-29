/** Words with names in them that one can press, as in the texts of the original (LinkTextArea). */
import type { Link, Words } from "./data.ts";
import { make } from "./dom.ts";

export type Follow = (link: Link) => void;
export function linkOf(link: Link, follow: Follow): HTMLElement {
  const element = Object.assign(make("button", "word-link", `[${link.name}]`), { type: "button" } as const);
  element.style.setProperty("--ink", link.color);
  element.addEventListener("click", (event) => { event.stopPropagation(); follow(link); });
  return element;
}
export const wordsView = (words: Words, follow: Follow): readonly (string | HTMLElement)[] => words.map((part) => (typeof part === "string" ? part : linkOf(part, follow)));
export const plainWords = (words: Words): string => words.map((part) => (typeof part === "string" ? part : part.name)).join("");
