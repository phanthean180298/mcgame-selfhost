import type { Hero } from "../game/session.ts";
import { make } from "./dom.ts";

const NOTICE_TIME = 5000;

export interface Place { map(name: string): void; tell(words: string): void; stop(words: string): void }

export function showPlace(ui: HTMLElement, hero: Hero): Place {
  const map = make("p", "place", "Đang tải bản đồ…");
  const status = make("p", "notice");
  status.role = "status";
  status.hidden = true;
  let timer = 0;
  const tell = (words: string): void => {
    status.textContent = words;
    status.hidden = false;
    clearTimeout(timer);
    timer = window.setTimeout(() => { status.hidden = true; }, NOTICE_TIME);
  };
  ui.replaceChildren(make("header", "hud", make("p", "who", make("strong", "", hero.name), ` Cấp ${hero.level}`), map), status);
  return { map: (name) => { map.textContent = name; status.hidden = true; }, tell, stop: (words) => { tell(words); clearTimeout(timer); } };
}
