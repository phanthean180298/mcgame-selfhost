import { make } from "./dom.ts";
import { endSplash, tellSplash } from "./entry/splash.ts";

const NOTICE_TIME = 5000;
const NEWS_TIME = 12_000;
/** The newest news stands on a banner, the older ones below it. */
const NEWS_LINES = 4;

export interface Place { map(name: string): void; tell(words: string): void; /** For everybody: an event starts, somebody finds a treasure. */ news(words: string): void; stop(words: string): void; /** The name of the map opens the map window. */ onMap: () => void }

export function showPlace(ui: HTMLElement): Place {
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
  const news = make("div", "news");
  news.role = "log";
  const announce = (words: string): void => {
    const line = make("p", "", words);
    news.prepend(line);
    while (news.children.length > NEWS_LINES) news.lastElementChild!.remove();
    window.setTimeout(() => line.remove(), NEWS_TIME);
  };
  ui.replaceChildren(make("header", "hud", make("p", "place", map)), news, status);
  const place: Place = { onMap: () => undefined, map: (name) => { map.textContent = name; status.hidden = true; endSplash(true); }, tell, news: announce, stop: (words) => { endSplash(false); tell(words); clearTimeout(timer); } };
  return place;
}
