import { wordsOf } from "./dom.ts";

export function signInForm(ui: HTMLElement, signIn: (user: string, pass: string) => Promise<void>): void {
  const form = ui.querySelector<HTMLFormElement>("#sign-in")!;
  const status = form.querySelector("p")!;
  const button = form.querySelector("button")!;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const about = new FormData(form);
    button.disabled = true;
    status.textContent = "Đang đăng nhập…";
    signIn(String(about.get("user")).trim(), String(about.get("pass"))).catch((error: unknown) => {
      status.textContent = wordsOf(error);
      button.disabled = false;
    });
  });
}
