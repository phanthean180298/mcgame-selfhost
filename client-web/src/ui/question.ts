/** How a small question stands on the screen: as large as the Alert and the InputPanel of the original, and Enter says yes. */
import "./question.css";
import { make } from "./dom.ts";
import { originalWindow, placesFor } from "./original.ts";

/** The widest question, and the height of the box of the original that asks for a number. */
const LARGEST = { width: 300, height: 126 };
/** The box of the original that asks for a word. Longer words make it higher. */
const INPUT = { width: 190, height: 126 };
const WRITING = "input, textarea, select, [contenteditable]";

export type Answer = "yes" | "own" | "nothing";
/** Who answers a pressed Enter: "yes" is the button that agrees, "own" what has the focus, "nothing" a key that is only held down. */
export function answerOf({ repeat, isInside, isButton, writes }: { readonly repeat: boolean; readonly isInside: boolean; readonly isButton: boolean; readonly writes: boolean }): Answer {
  if (writes && !isInside) return "own";
  if (repeat) return "nothing";
  return isInside && (isButton || writes) ? "own" : "yes";
}

/** The Alert of the original: words in a small frame, and the answers under them. */
export function alertBox(title: string, words: string | readonly (Node | string)[], answers: readonly HTMLButtonElement[], away: () => void): HTMLElement {
  const box = make("section", "question alert", make("p", "", ...(typeof words === "string" ? [words] : words)), make("div", "row", ...answers));
  box.role = "alertdialog";
  box.ariaLabel = title || "Câu hỏi";
  box.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    away();
  });
  return box;
}
/** The InputPanel of the original: a small window with a title. */
export function inputBox(title: string, away: () => void, ...inside: readonly Node[]): HTMLElement {
  const box = originalWindow(title, INPUT, away, ...inside);
  Object.assign(box.style, { width: "", height: "" });
  box.classList.add("question", "input-box");
  return box;
}

export function standQuestion(ui: HTMLElement, box: HTMLElement, yes: HTMLButtonElement, first: HTMLElement = yes): void {
  const fit = (): void => { box.style.zoom = String(placesFor([LARGEST], { width: innerWidth, height: innerHeight })[0]!.zoom); };
  const listening = new AbortController();
  const { signal } = listening;
  ui.querySelector(":scope > .question")?.remove();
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
  /* Enter says yes wherever the focus is, so the button needs no ring until Tab moves on. */
  first.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
}
