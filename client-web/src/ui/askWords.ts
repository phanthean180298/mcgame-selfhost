/** A small box in the middle of the screen that asks for words or numbers. */
import "./askWords.css";
import { make } from "./dom.ts";
import { button, panel } from "./frame.ts";
import { standQuestion } from "./question.ts";

/** What done answers is told under the fields, and the box stays open. */
export function askWords(ui: HTMLElement, title: string, yes: string, fields: readonly HTMLElement[], done: () => string | undefined): void {
  ui.querySelector(":scope > .question")?.remove();
  const problem = make("p", "problem");
  problem.role = "alert";
  const box = panel(title, () => box.remove());
  const agree = Object.assign(button(yes, "main", () => undefined), { type: "submit" } as const);
  const form = make("form", "ask", ...fields, problem, make("div", "row", agree, button("Thôi", "plain", () => box.remove())));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const wrong = done();
    if (wrong) problem.textContent = wrong;
    else box.remove();
  });
  box.append(form);
  box.classList.add("question");
  standQuestion(ui, box, agree, form.querySelector<HTMLElement>("input, select, textarea") ?? agree);
}
/** A field with its name above it. */
export function named(words: string, input: HTMLElement): HTMLElement { return make("label", "", words, input); }
