import type { Hero } from "../game/session.ts";
import { make } from "./dom.ts";
import { endSplash, tellSplash } from "./entry/splash.ts";

const NOTICE_TIME = 5000;

export interface Place { map(name: string): void; tell(words: string): void; stop(words: string): void; /** The name of the map opens the map window. */ onMap: () => void }

export function showPlace(ui: HTMLElement, hero: Hero): Place {
  const map = make("button", "", "Đang tải bản đồ…");
  map.type = "button";
  map.addEventListener("click", () => place.onMap());
  const status = make("p", "notice");
  status.role = "status";
  status.hidden = true;
  let timer = 0;
  const tell = (words: string): void => {
    tellSplash(words);
    status.textContent = words;
    status.hidden = false;
    clearTimeout(timer);
    timer = window.setTimeout(() => { status.hidden = true; }, NOTICE_TIME);
  };
  ui.replaceChildren(make("header", "hud", make("p", "who", make("strong", "", hero.name), ` Cấp ${hero.level}`), make("p", "place", map)), status);
  const place: Place = { onMap: () => undefined, map: (name) => { map.textContent = name; status.hidden = true; endSplash(true); }, tell, stop: (words) => { endSplash(false); tell(words); clearTimeout(timer); } };
  return place;
}
