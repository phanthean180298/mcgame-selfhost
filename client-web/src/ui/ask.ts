/** The questions of the original in the middle of the screen, and one way to tell why the server refused. */
import { coloured } from "./colouredWords.ts";
import { make, wordsOf } from "./dom.ts";
import { StillLocked } from "../game/moneyLock.ts";
import { secondWord } from "../game/secondWord.ts";
import { button } from "./frame.ts";
import { alertBox, inputBox, standQuestion } from "./question.ts";

const VIETNAMESE = /[^\x00-\x7f]/;

/** What stands on the two buttons of a question. */
export type Answers = readonly [yes: string, no: string];
const YES_NO: Answers = ["Có", "Không"];
type Words = string | readonly (Node | string)[];
/** A question in the middle of the screen, as the Alert of the original: no title, the button that agrees first. There is only one at a time: a new one takes the place of the old one. */
export function askBox(ui: HTMLElement, title: string, words: Words, done: () => void, undone: () => void = () => undefined, [yes, no]: Answers = YES_NO): void {
  const away = (): void => { box.remove(); undone(); };
  const agree = button(yes, "plain", () => { box.remove(); done(); });
  const box = alertBox(title, words, [agree, button(no, "plain", away)], away);
  standQuestion(ui, box, agree);
}
/** Only tells something: one button puts it away. */
export function showBox(ui: HTMLElement, title: string, words: Words, yes = "OK"): void {
  const away = (): void => box.remove();
  const agree = button(yes, "plain", away);
  const box = alertBox(title, words, [agree], away);
  standQuestion(ui, box, agree);
}
/** The rules of an event: many words from left to right, one button. */
export function showRules(ui: HTMLElement, words: string, title = "Quy tắc"): void {
  showBox(ui, title, coloured(words), "Có");
  ui.querySelector(":scope > .alert")?.classList.add("rules");
}
/** The same with more than one way to say yes. Enter takes the first. */
export function askChoice(ui: HTMLElement, title: string, words: string, choices: readonly (readonly [name: string, done: () => void])[]): void {
  const away = (): void => box.remove();
  const ways = choices.map(([name, done]) => button(name, "plain", () => { away(); done(); }));
  const no = button("Hủy", "plain", away);
  const box = alertBox(title, words, [...ways, no], away);
  standQuestion(ui, box, ways[0] ?? no);
}
const typePassword = (ui: HTMLElement, title: string, done: (word: string) => void): void => askWord(ui, title, coloured("{#fd4f1a|Mã bảo vệ (Mặc định: 123456)}"), secondPassword(), done);
/** How a thing that needs the second password goes on when the server has taken the password before: at once, after this question, or it asks again all the same. */
export interface Known { readonly question?: string; readonly again?: boolean }
/** Asks for the second password in the middle of the screen, always with the same words, but only until the server has taken it once. */
export function askPassword(ui: HTMLElement, title: string, done: (word: string) => void, { question, again = false }: Known = {}): void {
  const { known } = secondWord;
  if (known === "" || again) return typePassword(ui, title, (word) => { secondWord.type(word); done(word); });
  if (question === undefined) return done(known);
  askBox(ui, "", question, () => done(known));
}
/** The same for who waits for the word: nothing when the box goes away without an answer. */
export const passwordOf = (ui: HTMLElement, title: string): Promise<string | undefined> => new Promise((done) => {
  typePassword(ui, title, done);
  const box = ui.querySelector(":scope > .question");
  const watch = new MutationObserver(() => { if (box?.isConnected) return; watch.disconnect(); done(undefined); });
  watch.observe(ui, { childList: true });
});
/** Asks for a word or a number in the middle of the screen, as the InputPanel of the original. A number has "Tối đa" beside it. */
export function askWord(ui: HTMLElement, title: string, words: Words, word: HTMLInputElement | HTMLSelectElement, done: (word: string) => void): void {
  const away = (): void => box.remove();
  const agree = Object.assign(button("OK", "pay", () => undefined), { type: "submit" } as const);
  const isCount = word instanceof HTMLInputElement && word.type === "number";
  const field = isCount ? make("div", "count-row", word, button("Tối đa", "pay", () => { word.value = word.max; word.focus(); })) : word;
  const form = make("form", "ask", field, make("div", "row", agree, button("Hủy", "pay", away)));
  const box = inputBox(title, away, make("p", "", ...(typeof words === "string" ? [words] : words)), form);
  form.addEventListener("submit", (event) => { event.preventDefault(); away(); done(word.value); });
  standQuestion(ui, box, agree, word);
  if (word instanceof HTMLInputElement) word.select();
}
export const secondPassword = (): HTMLInputElement =>
  Object.assign(make("input"), { type: "password", required: true, ariaLabel: "Mật khẩu cấp 2", autocomplete: "off" } as const);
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
    if (error instanceof StillLocked) return;
    if (session.notes !== notes) return;
    const words = wordsOf(error);
    tell(VIETNAMESE.test(words) ? words : failed);
  }
}
