/** Somebody on the map says something: the box over the head from the original. It follows the figure for five seconds. */
import { make } from "./dom.ts";

export type Spot = readonly [x: number, y: number];
const STAYS = 5000;
const EDGE = 6;
/** Longer words get a wider box, so it does not grow into a tower. */
const LONG = 80;

/** Keeps something over a head until its time is up or the figure leaves. */
export function over(ui: HTMLElement, box: HTMLElement, spot: () => Spot | undefined, stays: number): void {
  ui.append(box);
  const [width, height] = [box.offsetWidth, box.offsetHeight];
  const until = performance.now() + stays;
  const follow = (): void => {
    const at = spot();
    if (!at || !box.isConnected || performance.now() > until) return box.remove();
    const left = Math.max(EDGE, Math.min(innerWidth - width - EDGE, at[0] - width / 2));
    box.style.setProperty("--tail", `${at[0] - left}px`);
    box.style.transform = `translate(${left}px, ${Math.max(EDGE, at[1] - height - EDGE * 2)}px)`;
    requestAnimationFrame(follow);
  };
  follow();
}
export function sayOver(ui: HTMLElement, spot: () => Spot | undefined, words: string): boolean {
  if (!spot()) return false;
  ui.querySelector(":scope > .says")?.remove();
  const box = make("p", words.length > LONG ? "says long" : "says", words);
  box.role = "status";
  over(ui, box, spot, STAYS);
  return true;
}
