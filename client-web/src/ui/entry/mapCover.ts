/** The loading screen between two maps and two channels, as LoaderCanvas.as of the original has it: the world on parchment, a hint, and a bar with the percent in it. The picture is the redrawn world of the map window. */
import { make } from "../dom.ts";
import "./mapCover.css";
import { isCovered, raise } from "./splash.ts";
import { TIPS } from "./tips.ts";

const OPENING = 260;
let kept: HTMLElement | undefined;
/** One picture for all changes of map, so that it is there at once. */
const world = (): HTMLElement => kept ??= make("picture", "cover-world",
  Object.assign(make("source"), { type: "image/avif", srcset: "/art/world/1.avif" }),
  Object.assign(make("img"), { src: "/art/world/1.webp", alt: "", width: 1536, height: 1024, draggable: false }));

/** Fetches the picture while the player still looks at the first loading screen. */
export const warmCover = (): void => void world();

/** Between two maps the screen is there at once. At the first map the river already is, from the choice of the character. */
export function coverMap(): void {
  if (isCovered()) return;
  const words = make("p", "cover-words", TIPS[Math.floor(Math.random() * TIPS.length)] ?? "");
  words.role = "status";
  const label = make("span");
  const bar = make("div", "cover-bar", make("i"), label);
  bar.role = "progressbar";
  bar.ariaLabel = "Tải bản đồ";
  const view = make("div", "map-cover", world(), make("div", "cover-foot", words, bar));
  raise({ view, words, opening: OPENING, fill: (part) => {
    const percent = Math.round(part * 100);
    view.style.setProperty("--part", String(part));
    bar.ariaValueNow = String(percent);
    label.textContent = `Tải bản đồ ${percent}%`;
  } });
  /** Enter must not press again what led to the other map. Who writes in the chat goes on. */
  const { activeElement } = document;
  if (activeElement instanceof HTMLElement && !activeElement.matches("input, textarea, select")) activeElement.blur();
}
