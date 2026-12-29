/** A small box in the middle of the screen that asks for words or numbers. */
import "./askWords.css";
import { make } from "./dom.ts";
import { button } from "./frame.ts";
import { inputBox, standQuestion } from "./question.ts";

/** What done answers is told under the fields, and the box stays open. */
export function askWords(ui: HTMLElement, title: string, fields: readonly HTMLElement[], done: () => string | undefined): void {
  const problem = make("p", "problem");
  problem.role = "alert";
  const agree = Object.assign(button("OK", "pay", () => undefined), { type: "submit" } as const);
  const form = make("form", "ask", ...fields, problem, make("div", "row", agree, button("Hủy", "pay", () => box.remove())));
  const box = inputBox(title, () => box.remove(), form);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const wrong = done();
    if (wrong) problem.textContent = wrong;
    else box.remove();
  });
  standQuestion(ui, box, agree, form.querySelector<HTMLElement>("input, select, textarea") ?? agree);
}
/** A field with its name above it. */
export function named(words: string, input: HTMLElement): HTMLElement { return make("label", "", words, input); }
