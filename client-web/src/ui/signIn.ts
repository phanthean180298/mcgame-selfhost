import { StillPlaying } from "../net/channel.ts";
import { wordsOf } from "./dom.ts";
import { warmSplash } from "./entry/splash.ts";
import { warmStage } from "./entry/stage.ts";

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

export function signInForm(ui: HTMLElement, signIn: (user: string, pass: string, force: boolean) => Promise<void>, comeBack: () => Promise<void> | undefined): void {
  const form = ui.querySelector<HTMLFormElement>("#sign-in")!;
  const field = (name: string): HTMLInputElement => form.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
  const status = form.querySelector("p")!;
  const button = form.querySelector("button")!;
  const before = kept();
  if (before && !field("user").value) {
    field("user").value = before;
    field("keep").checked = true;
  }
  const usual = button.textContent;
  let taken = false;
  const offerForce = (on: boolean): void => {
    taken = on;
    button.textContent = on ? "Vào và ngắt nơi kia" : usual;
  };
  field("user").addEventListener("input", () => offerForce(false));
  warmSplash();
  warmStage();
  const coming = comeBack();
  if (coming) {
    button.disabled = true;
    status.textContent = "Đang mở lại danh sách nhân vật…";
    coming.catch((error: unknown) => {
      status.textContent = wordsOf(error);
      button.disabled = false;
    });
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const user = field("user").value.trim();
    button.disabled = true;
    status.textContent = "Đang đăng nhập…";
    signIn(user, field("pass").value, taken).then(() => keep(field("keep").checked ? user : undefined)).catch((error: unknown) => {
      status.textContent = wordsOf(error);
      offerForce(error instanceof StillPlaying);
      button.disabled = false;
    });
  });
}
