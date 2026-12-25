/** The word "Combo" with its number, which grows in the middle of the screen and stays for two seconds. */
import "./combo.css";
import { make } from "./dom.ts";

const [MOST, SHOWN] = [20, 2000];
export function showCombo(count: number): void {
  document.querySelector(".combo-word")?.remove();
  const word = Object.assign(make("img", "combo-word"), { src: `/art/field/combo-${Math.min(count, MOST)}.svg`, alt: `Combo ${count}` });
  document.querySelector("#ui")?.append(word);
  setTimeout(() => word.remove(), SHOWN);
}
