/** How a small question stands on the screen: as large as the Alert and the InputPanel of the original, and Enter says yes. */
import "./question.css";
import { placesFor } from "./original.ts";

/** The widest question, and the height of the box of the original that asks for a number. */
const LARGEST = { width: 300, height: 126 };
const WRITING = "input, textarea, select, [contenteditable]";

export type Answer = "yes" | "own" | "nothing";
/** Who answers a pressed Enter: "yes" is the button that agrees, "own" what has the focus, "nothing" a key that is only held down. */
export function answerOf({ repeat, isInside, isButton, writes }: { readonly repeat: boolean; readonly isInside: boolean; readonly isButton: boolean; readonly writes: boolean }): Answer {
  if (writes && !isInside) return "own";
  if (repeat) return "nothing";
  return isInside && (isButton || writes) ? "own" : "yes";
}

export function standQuestion(ui: HTMLElement, box: HTMLElement, yes: HTMLButtonElement, first: HTMLElement = yes): void {
  const fit = (): void => { box.style.zoom = String(placesFor([LARGEST], { width: innerWidth, height: innerHeight })[0]!.zoom); };
  const listening = new AbortController();
  const { signal } = listening;
  box.classList.add("small-question");
  fit();
  addEventListener("resize", () => { if (box.isConnected) fit(); else listening.abort(); }, { signal });
  addEventListener("keydown", (event) => {
    if (!box.isConnected) return listening.abort();
    const { key, repeat, isComposing, target } = event;
    if (key !== "Enter" || isComposing || !(target instanceof Element)) return;
    const answer = answerOf({ repeat, isInside: box.contains(target), isButton: target.matches("button"), writes: target.matches(WRITING) });
    if (answer === "own") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (answer === "yes") yes.click();
  }, { signal, capture: true });
  ui.append(box);
  first.focus({ preventScroll: true });
}
