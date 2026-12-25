/** A button for what cannot be taken back: it asks once more in its own place. */
import { button } from "./frame.ts";

export function twice(words: string, question: string, act: () => Promise<unknown>, failed: (error: unknown) => void): HTMLButtonElement {
  const press = button(words, "plain", () => {
    if (press.textContent !== question) { press.textContent = question; return; }
    press.disabled = true;
    act().catch((error: unknown) => { press.disabled = false; press.textContent = words; failed(error); });
  });
  press.addEventListener("blur", () => { press.textContent = words; });
  return press;
}
