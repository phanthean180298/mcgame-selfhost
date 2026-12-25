import type { Hero } from "../game/session.ts";
import { portraitOf } from "../world/look.ts";
import { make, wordsOf } from "./dom.ts";

export function showHeroes(ui: HTMLElement, heroes: readonly Hero[], enter: (hero: Hero) => Promise<void>): void {
  const status = make("p");
  status.role = "status";
  const list = make("ul", "heroes");
  for (const hero of heroes) {
    const face = make("img");
    Object.assign(face, { src: portraitOf(hero.portrait) ?? "", alt: "", width: 64, height: 64 });
    const button = make("button", "hero", face, make("strong", "", hero.name), make("span", "", `Cấp ${hero.level}`));
    button.type = "button";
    button.disabled = hero.leaving;
    button.addEventListener("click", () => {
      list.inert = true;
      status.textContent = "Đang vào bản đồ…";
      enter(hero).catch((error: unknown) => {
        list.inert = false;
        status.textContent = wordsOf(error);
      });
    });
    list.append(make("li", "", button));
  }
  if (heroes.length === 0) status.textContent = "Tài khoản này chưa có nhân vật. Bản này chưa có màn tạo nhân vật.";
  ui.replaceChildren(make("section", "panel entry", make("h1", "", "Chọn nhân vật"), list, status));
}
