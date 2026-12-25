/** The 23 small faces of the original, cut from one picture (6 x 4 places of 30 dots). They stand in the chat and over a head for three seconds. */
import "./faces.css";
import { FACES } from "../game/chat.ts";
import { make } from "./dom.ts";
import { over, type Spot } from "./sayBubble.ts";

const ACROSS = 6;
const STAYS = 3000;

export function face(code: string): HTMLElement {
  const place = FACES.indexOf(code);
  const element = make("i", "face");
  element.style.setProperty("--x", String(place % ACROSS));
  element.style.setProperty("--y", String(Math.floor(place / ACROSS)));
  element.role = "img";
  element.ariaLabel = code;
  return element;
}
/** Words with the faces in the places of their codes. */
export const withFaces = (words: string): readonly (string | HTMLElement)[] =>
  words.split(/(\/[a-z]+)/).filter((part) => part !== "").map((part) => (FACES.includes(part) ? face(part) : part));
export function faceOver(ui: HTMLElement, who: string, spot: () => Spot | undefined, code: string): void {
  if (!spot()) return;
  const box = make("div", "face-over", face(code));
  box.dataset.who = who;
  for (const old of ui.querySelectorAll<HTMLElement>(":scope > .face-over")) if (old.dataset.who === who) old.remove();
  over(ui, box, spot, STAYS);
}
