/** The lotus pond between the choice of a character and the map. It covers real loading only and never adds waiting: the map shows as soon as it is ready. */
import { make } from "../dom.ts";
import "./splash.css";
import left from "./left.webp";
import logo from "./logo.webp";
import right from "./right.webp";
import tip from "./tip.webp";
import water from "./water.webp";

const FILES_OF_A_MAP = 3;
const ASKED = 0.12;
const SLOW = 8000;
const LONGEST = 25000;
const OPENING = 800;

interface Splash { readonly view: HTMLElement; tell(words: string): void; end(shown: boolean): void }
let current: Splash | undefined;

const picture = (src: string, className: string): HTMLImageElement => Object.assign(make("img", className), { src, alt: "", draggable: false });

/** Fetches the pictures while the player types, so the pond is there at once. */
export function warmSplash(): void {
  const fetchAll = (): void => [water, left, right, tip].forEach((src) => { new Image().src = src; });
  if ("requestIdleCallback" in window) requestIdleCallback(fetchAll, { timeout: 3000 });
  else setTimeout(fetchAll, 500);
}

export function showSplash(name: string): void {
  endSplash(false);
  const words = make("p", "splash-words", `${name} đang vào bản đồ…`);
  words.role = "status";
  const bar = make("div", "splash-bar", make("div", "splash-tube", make("div", "splash-fill")), make("div", "splash-tip", picture(tip, "")));
  bar.role = "progressbar";
  bar.ariaLabel = "Tải bản đồ";
  const view = make("div", "splash",
    picture(water, "splash-water"), picture(water, "splash-water back"),
    picture(left, "splash-side left"), picture(right, "splash-side right"),
    make("div", "splash-middle", Object.assign(picture(logo, "splash-logo"), { alt: "Vô Ưu Đại Lục" }), make("p", "splash-motto", "Uống nước nhớ nguồn"), bar, words));

  const fill = (part: number): void => {
    view.style.setProperty("--part", String(part));
    bar.ariaValueNow = String(Math.round(part * 100));
  };
  let files = 0;
  const watcher = new PerformanceObserver((list) => {
    files += list.getEntries().filter(({ name: file }) => file.includes("/art/maps/")).length;
    fill(ASKED + (0.9 - ASKED) * Math.min(1, files / FILES_OF_A_MAP));
  });
  watcher.observe({ type: "resource" });
  const slow = setTimeout(() => { words.textContent = "Mạng hơi chậm, vẫn đang tải bản đồ…"; }, SLOW);
  const longest = setTimeout(() => endSplash(true), LONGEST);

  document.body.append(view);
  requestAnimationFrame(() => fill(ASKED));
  current = {
    view,
    tell: (text) => { clearTimeout(slow); words.textContent = text; },
    end: (shown) => {
      watcher.disconnect();
      clearTimeout(slow);
      clearTimeout(longest);
      if (!shown) return view.remove();
      fill(1);
      view.classList.add("open");
      setTimeout(() => view.remove(), OPENING);
    },
  };
}

/** Messages that come while the pond covers the screen are shown on it. */
export const tellSplash = (words: string): void => current?.tell(words);

/** With `shown`, the leaves part and the map appears. Without it, the pond goes away at once, for a failure. */
export function endSplash(shown: boolean): void {
  const ending = current;
  current = undefined;
  if (!ending) return;
  if (!shown) return ending.end(false);
  requestAnimationFrame(() => requestAnimationFrame(() => ending.end(true)));
}
