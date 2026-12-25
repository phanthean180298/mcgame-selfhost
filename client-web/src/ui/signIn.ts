import { wordsOf } from "./dom.ts";
import { warmSplash } from "./entry/splash.ts";

const KEPT_NAME = "vudl.account";

/** Remembers the account name only, never the password. */
function keep(name: string | undefined): void {
  try {
    if (name) localStorage.setItem(KEPT_NAME, name);
    else localStorage.removeItem(KEPT_NAME);
  } catch (error) { console.warn("The account name could not be kept.", error); }
}
function kept(): string {
  try { return localStorage.getItem(KEPT_NAME) ?? ""; } catch { return ""; }
}

export function signInForm(ui: HTMLElement, signIn: (user: string, pass: string) => Promise<void>): void {
  const form = ui.querySelector<HTMLFormElement>("#sign-in")!;
  const field = (name: string): HTMLInputElement => form.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
  const status = form.querySelector("p")!;
  const button = form.querySelector("button")!;
  const before = kept();
  if (before && !field("user").value) {
    field("user").value = before;
    field("keep").checked = true;
  }
  warmSplash();
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const user = field("user").value.trim();
    button.disabled = true;
    status.textContent = "Đang đăng nhập…";
    signIn(user, field("pass").value).then(() => keep(field("keep").checked ? user : undefined)).catch((error: unknown) => {
      status.textContent = wordsOf(error);
      button.disabled = false;
    });
  });
}
