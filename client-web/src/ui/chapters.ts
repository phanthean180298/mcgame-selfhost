/** The list of chapters of the original (ButtonTree): dark buttons with orange words, those below a chapter set to the right. */
import "./chapters.css";
import { make } from "./dom.ts";
import { fill } from "./exact.ts";

export interface Chapter { readonly name: string; readonly isOn: boolean; readonly isUnder?: boolean; readonly isOpen?: boolean; readonly press: () => void }
/** How far the ones below stand to the right. */
const UNDER = 24;
export function chapterRows(width: number, all: readonly Chapter[], size?: number): readonly HTMLElement[] {
  return all.map(({ name, isOn, isUnder = false, isOpen, press }) => {
    const own = width - (isUnder ? UNDER : 0);
    const button = make("button", isUnder ? "chapter under" : "chapter");
    button.type = "button";
    button.style.width = `${own}px`;
    if (isOn) button.ariaCurrent = "page";
    if (isOpen !== undefined) button.ariaExpanded = String(isOpen);
    fill(button, name, own - 4, size);
    button.addEventListener("click", press);
    return button;
  });
}
