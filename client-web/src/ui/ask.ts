/** Small questions inside a window, and one way to tell why the server refused. */
import { make, wordsOf } from "./dom.ts";
import { button } from "./frame.ts";

const VIETNAMESE = /[^\x00-\x7f]/;

/** A form that takes the place of the buttons of an explanation until it is answered. */
export function askIn(about: HTMLElement, yes: string, words: readonly HTMLElement[], back: () => void, done: () => void): void {
  const form = make("form", "ask", ...words, make("div", "row", button("Thôi", "plain", back), Object.assign(button(yes, "main", () => undefined), { type: "submit" })));
  form.addEventListener("submit", (event) => { event.preventDefault(); done(); });
  about.querySelector(".row")?.replaceWith(form);
  form.scrollIntoView({ block: "nearest" });
  (form.querySelector("input") ?? form.querySelector("button"))?.focus();
}
export const secondPassword = (): HTMLInputElement =>
  Object.assign(make("input"), { type: "password", required: true, placeholder: "Mật khẩu cấp 2", ariaLabel: "Mật khẩu cấp 2", autocomplete: "off" } as const);
export const countInput = (first: number, most: number): HTMLInputElement =>
  Object.assign(make("input"), { type: "number", min: "1", max: String(most), value: String(first), required: true, inputMode: "numeric", ariaLabel: "Số lượng" });

/** The server often sends its own note with a refusal, and some of its reasons are English. */
export async function attempt(session: { readonly notes: number }, tell: (words: string) => void, asked: Promise<unknown>, failed: string): Promise<void> {
  const { notes } = session;
  try { await asked; } catch (error) {
    if (session.notes !== notes) return;
    const words = wordsOf(error);
    tell(VIETNAMESE.test(words) ? words : failed);
  }
}
