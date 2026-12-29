/** The list of the original (CustomMenu) that tells what can be done with a pressed line. Any other press puts it away. */
import "./grid.css";
import { make } from "./dom.ts";
import { placesFor } from "./original.ts";

export type MenuLine = readonly [words: string, act: () => void, color?: string];
const EDGE = 4;
let shown: HTMLElement | undefined;
export function dropMenu(): void { shown?.remove(); shown = undefined; }

/** Each part stands between two lines. */
export function popMenu(ui: HTMLElement, x: number, y: number, ...parts: readonly (readonly MenuLine[])[]): void {
  dropMenu();
  const line = ([words, act, color = ""]: MenuLine): HTMLElement => {
    const press = Object.assign(make("button", "", words), { type: "button", role: "menuitem" });
    press.style.color = color;
    press.addEventListener("click", () => { dropMenu(); act(); });
    return press;
  };
  const menu = make("div", "pop-menu", ...parts.filter((part) => part.length > 0).flatMap((part, index) => [...(index > 0 ? [make("hr")] : []), ...part.map(line)]));
  menu.role = "menu";
  menu.addEventListener("keydown", (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (event.key === "Escape") dropMenu();
    else if (step) { const all = [...menu.querySelectorAll("button")]; all[(all.indexOf(document.activeElement as HTMLButtonElement) + step + all.length) % all.length]?.focus(); }
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  shown = menu;
  ui.append(menu);
  const zoom = placesFor([{ width: 200, height: 200 }], { width: innerWidth, height: innerHeight })[0]!.zoom;
  menu.style.zoom = String(zoom);
  const { width, height } = menu.getBoundingClientRect();
  const [left, top] = [Math.max(EDGE, Math.min(x, innerWidth - width - EDGE)), Math.max(EDGE, Math.min(y, innerHeight - height - EDGE))];
  Object.assign(menu.style, { left: `${left / zoom}px`, top: `${top / zoom}px` });
  menu.querySelector("button")?.focus({ preventScroll: true });
}
addEventListener("pointerdown", ({ target }) => { if (shown && !(target instanceof Node && shown.contains(target))) dropMenu(); }, true);
/** A key that opens or shuts a window puts it away too. */
addEventListener("keydown", ({ key }) => { if (key.length === 1 && key !== " ") dropMenu(); }, true);
