/** Small questions inside a window, and one way to tell why the server refused. */
import { make, wordsOf } from "./dom.ts";
import { button, panel } from "./frame.ts";
import { standQuestion } from "./question.ts";

const VIETNAMESE = /[^\x00-\x7f]/;

/** A form that takes the place of the buttons of an explanation until it is answered. */
export function askIn(about: HTMLElement, yes: string, words: readonly HTMLElement[], back: () => void, done: () => void): void {
  const form = make("form", "ask", ...words, make("div", "row", button("Thôi", "plain", back), Object.assign(button(yes, "main", () => undefined), { type: "submit" })));
  form.addEventListener("submit", (event) => { event.preventDefault(); done(); });
  about.querySelector(".row")?.replaceWith(form);
  form.scrollIntoView({ block: "nearest" });
  (form.querySelector<HTMLElement>("input, select") ?? form.querySelector("button"))?.focus();
}
/** A question in the middle of the screen. There is only one at a time: a new one takes the place of the old one. As in the original the button that agrees stands first. */
export function askBox(ui: HTMLElement, title: string, words: string | readonly (Node | string)[], yes: string, done: () => void, undone: () => void = () => undefined, no = "Thôi"): void {
  ui.querySelector(":scope > .question")?.remove();
  const away = (): void => { box.remove(); undone(); };
  const agree = button(yes, "main", () => { box.remove(); done(); });
  const box = panel(title, away, make("p", "", ...(typeof words === "string" ? [words] : words)), make("div", "row", agree, button(no, "plain", away)));
  box.classList.add("question");
  standQuestion(ui, box, agree);
}
/** Only tells something: one button puts it away. */
export function showBox(ui: HTMLElement, title: string, words: readonly (Node | string)[], yes: string): void {
  ui.querySelector(":scope > .question")?.remove();
  const away = (): void => box.remove();
  const agree = button(yes, "main", away);
  const box = panel(title, away, make("p", "", ...words), make("div", "row", agree));
  box.classList.add("question");
  standQuestion(ui, box, agree);
}
/** The same with more than one way to say yes. Enter takes the first. */
export function askChoice(ui: HTMLElement, title: string, words: string, choices: readonly (readonly [name: string, done: () => void])[]): void {
  ui.querySelector(":scope > .question")?.remove();
  const away = (): void => box.remove();
  const ways = choices.map(([name, done]) => button(name, "main", () => { away(); done(); }));
  const no = button("Thôi", "plain", away);
  const box = panel(title, away, make("p", "", words), make("div", "row", ...ways, no));
  box.classList.add("question");
  standQuestion(ui, box, ways[0] ?? no);
}
/** Asks for the second password in the middle of the screen. */
export const askPassword = (ui: HTMLElement, title: string, words: string, yes: string, done: (word: string) => void): void => askWord(ui, title, words, secondPassword(), yes, done);
/** Asks for a word or a number in the middle of the screen. */
export function askWord(ui: HTMLElement, title: string, words: string, word: HTMLInputElement | HTMLSelectElement, yes: string, done: (word: string) => void): void {
  ui.querySelector(":scope > .question")?.remove();
  const away = (): void => box.remove();
  const agree = Object.assign(button(yes, "main", () => undefined), { type: "submit" } as const);
  const form = make("form", "ask", word, make("div", "row", agree, button("Thôi", "plain", away)));
  const box = panel(title, away, make("p", "", words), form);
  form.addEventListener("submit", (event) => { event.preventDefault(); away(); done(word.value); });
  box.classList.add("question");
  standQuestion(ui, box, agree, word);
  if (word instanceof HTMLInputElement) word.select();
}
export const secondPassword = (): HTMLInputElement =>
  Object.assign(make("input"), { type: "password", required: true, placeholder: "Mật khẩu cấp 2", ariaLabel: "Mật khẩu cấp 2", autocomplete: "off" } as const);
export const countInput = (first: number, most: number): HTMLInputElement =>
  Object.assign(make("input"), { type: "number", min: "1", max: String(most), value: String(first), required: true, inputMode: "numeric", ariaLabel: "Số lượng" });

/** The short numbers that shut a room. */
export const codeInput = (label: string, longest: number): HTMLInputElement =>
  Object.assign(make("input"), { type: "text", required: true, maxLength: longest, pattern: `[0-9]{1,${longest}}`, inputMode: "numeric", ariaLabel: label, autocomplete: "off" } as const);
export const nameInput = (longest: number): HTMLInputElement =>
  Object.assign(make("input"), { type: "text", required: true, maxLength: longest, ariaLabel: "Tên", autocomplete: "off" } as const);
export function choiceInput(label: string, choices: readonly (readonly [value: string, name: string])[]): HTMLSelectElement {
  const all = choices.map(([value, name]) => Object.assign(make("option", "", name), { value }));
  const input = make("select");
  input.append(...all);
  input.ariaLabel = label;
  return input;
}

/** The server often sends its own note with a refusal, and some of its reasons are English. */
export async function attempt(session: { readonly notes: number }, tell: (words: string) => void, asked: Promise<unknown>, failed: string): Promise<void> {
  const { notes } = session;
  try { await asked; } catch (error) {
    if (session.notes !== notes) return;
    const words = wordsOf(error);
    tell(VIETNAMESE.test(words) ? words : failed);
  }
}
