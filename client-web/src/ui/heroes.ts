import type { Hero } from "../game/session.ts";
import { portraitOf } from "../world/look.ts";
import { make, wordsOf } from "./dom.ts";
import logo from "./entry/logo.webp";
import { endSplash, showSplash } from "./entry/splash.ts";

export function showHeroes(ui: HTMLElement, heroes: readonly Hero[], enter: (hero: Hero) => Promise<void>): void {
  const status = make("p");
  status.role = "status";
  const list = make("ul", "heroes");
  const title = Object.assign(make("img", "gate-logo"), { src: logo, alt: "Vô Ưu Đại Lục", width: 900, height: 606 });
  const screen = make("section", "gate choice", make("h1", "", title), make("div", "gate-box", make("h2", "", "Chọn nhân vật"), list, status));
  for (const hero of heroes) {
    const face = make("img");
    Object.assign(face, { src: portraitOf(hero.portrait) ?? "", alt: "", width: 68, height: 68 });
    const about = make("span", "", make("strong", "", hero.name), make("small", "", `Cấp ${hero.level}`));
    const button = make("button", "hero", face, about, make("em", "", hero.leaving ? "Đang chờ xóa" : "Vào game"));
    button.type = "button";
    button.disabled = hero.leaving;
    button.addEventListener("click", () => {
      list.inert = true;
      status.textContent = "";
      showSplash(hero.name);
      enter(hero).catch((error: unknown) => {
        endSplash(false);
        list.inert = false;
        status.textContent = wordsOf(error);
        if (!screen.isConnected) ui.replaceChildren(screen);
      });
    });
    list.append(make("li", "", button));
  }
  if (heroes.length === 0) status.textContent = "Tài khoản này chưa có nhân vật. Bản này chưa có màn tạo nhân vật.";
  ui.replaceChildren(screen);
}
