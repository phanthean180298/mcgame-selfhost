import { make } from "./dom.ts";
import { coverMap, warmCover } from "./entry/mapCover.ts";
import { endSplash, tellSplash } from "./entry/splash.ts";

/** Notes stand as in the original: red words without a box, three at a time, the others wait. Long ones stay longer than its two seconds. */
const [NOTICES, NOTICE_TIME, LETTER_TIME] = [3, 2000, 45];
const NEWS_TIME = 12_000;
/** The newest news stands on a banner, the older ones below it. */
const NEWS_LINES = 4;

export interface Place { map(name: string): void; /** Another map is loading: the loading screen covers the game. The words under it show if it takes longer than that screen stays. */ wait(waits: boolean): void; tell(words: string): void; /** For everybody: an event starts, somebody finds a treasure. */ news(words: string): void; stop(words: string): void; /** The name of the map opens the map window. */ onMap: () => void }

export function showPlace(ui: HTMLElement): Place {
  const map = make("button", "", "Đang tải bản đồ…");
  map.type = "button";
  map.addEventListener("click", () => place.onMap());
  const status = make("div", "notice");
  status.role = "status";
  let waiting: readonly string[] = [];
  const write = (words: string): void => {
    const line = make("p", "", words);
    status.append(line);
    window.setTimeout(() => {
      line.remove();
      const [next, ...rest] = waiting;
      if (next === undefined || status.children.length >= NOTICES) return;
      waiting = rest;
      write(next);
    }, Math.max(NOTICE_TIME, words.length * LETTER_TIME));
  };
  const tell = (words: string): void => {
    tellSplash(words);
    if (!words) return;
    if (status.children.length >= NOTICES) waiting = [...waiting, words]; else write(words);
  };
  const news = make("div", "news");
  news.role = "log";
  const announce = (words: string): void => {
    const line = make("p", "", words);
    news.prepend(line);
    while (news.children.length > NEWS_LINES) news.lastElementChild!.remove();
    window.setTimeout(() => line.remove(), NEWS_TIME);
  };
  warmCover();
  const loading = make("p", "map-wait", "Tải bản đồ…");
  loading.role = "status";
  loading.hidden = true;
  ui.replaceChildren(loading, make("header", "hud", make("p", "place", map)), news, status);
  const place: Place = { onMap: () => undefined, map: (name) => { map.textContent = name; waiting = []; status.replaceChildren(); endSplash(true); }, wait: (waits) => { loading.hidden = !waits; if (waits) coverMap(); else endSplash(true); }, tell, news: announce, stop: (words) => { endSplash(false); tellSplash(words); status.replaceChildren(make("p", "", words)); waiting = []; } };
  return place;
}
