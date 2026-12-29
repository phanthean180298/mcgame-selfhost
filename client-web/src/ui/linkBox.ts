/** The box a pressed name in the chat opens, as in the original. It stays until its cross, a press outside or Escape. */
import "./linkBox.css";
import { make } from "./dom.ts";
import type { Tell } from "./hover.ts";
import { spotFor } from "./hoverSpot.ts";

const ROOM = 8;
let shown: HTMLElement | undefined;
let asked = 0;
export function dropLinkBox(): void { asked++; shown?.remove(); shown = undefined; }

async function open(tell: Tell, x: number, y: number): Promise<void> {
  dropLinkBox();
  const turn = asked;
  const words = await tell();
  if (!words || turn !== asked) return;
  const cross = Object.assign(make("button", "close"), { type: "button", ariaLabel: "Đóng" });
  cross.addEventListener("click", dropLinkBox);
  const box = make("div", "hover-tip rich link-box", words, cross);
  box.role = "dialog";
  box.ariaLabel = "Thông tin";
  shown = box;
  document.body.append(box);
  const place = (): void => {
    const size = Math.min(1, (innerHeight - ROOM) / box.offsetHeight);
    box.style.scale = String(size);
    const { left, top } = spotFor({ x, y }, { width: box.offsetWidth * size, height: box.offsetHeight * size }, { width: innerWidth, height: innerHeight }, false);
    box.style.translate = `${left}px ${top}px`;
  };
  place();
  /** The facts come a moment later and make the box longer. */
  const grown = new ResizeObserver(() => { if (box.isConnected) place(); else grown.disconnect(); });
  grown.observe(box);
}
/** Makes a name open its box when it is pressed, by the mouse, a finger or the keyboard. */
export function opensBox(name: HTMLElement, tell: Tell): HTMLElement {
  Object.assign(name, { role: "button", tabIndex: 0 });
  const act = (x: number, y: number): void => void open(tell, x, y).catch((error: unknown) => console.warn("The box of a name in the chat could not be shown.", error));
  name.addEventListener("click", ({ clientX, clientY }) => act(clientX, clientY));
  name.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    const { right, top } = name.getBoundingClientRect();
    act(right, top);
  });
  return name;
}
if (typeof addEventListener === "function") {
  addEventListener("pointerdown", ({ target }) => { if (!(target instanceof Node && shown?.contains(target))) dropLinkBox(); }, true);
  addEventListener("keydown", (event) => { if (event.key === "Escape" && shown) { event.stopPropagation(); dropLinkBox(); } }, true);
}
