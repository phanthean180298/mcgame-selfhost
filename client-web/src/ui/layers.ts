/** Windows lie over each other as in the original: a pressed one comes to the front, and its title moves it. */

/** Above the map and its buttons, below questions and notices (100 and more in the styles). */
const LOWEST = 10;
/** So much of a title always stays on the screen. */
const HOLD = 60;
const WINDOWS = ':scope > [role="dialog"]:not(.question, .revive, .choices, .quick-picker)';
let order: readonly HTMLElement[] = [];

export function raise(element: HTMLElement): void {
  order = [...order.filter((other) => other !== element && other.isConnected), element];
  order.forEach((one, index) => { one.style.zIndex = String(LOWEST + index); });
}
/** A window that just opened: in front of all, and the keyboard goes on from it. */
export function bringUp(element: HTMLElement): void {
  raise(element);
  element.tabIndex = -1;
  element.focus({ preventScroll: true });
}
/** How far a window may go from its place, in dots of the screen. */
export function heldIn(box: { readonly left: number; readonly right: number; readonly top: number }, move: readonly [x: number, y: number], screen: { readonly width: number; readonly height: number }): readonly [x: number, y: number] {
  const [x, y] = move;
  return [Math.min(screen.width - HOLD - box.left, Math.max(HOLD - box.right, x)), Math.min(screen.height - HOLD - box.top, Math.max(-box.top, y))];
}
export function watchLayers(ui: HTMLElement): void {
  ui.addEventListener("pointerdown", (event) => {
    const { target } = event;
    if (!(target instanceof Element)) return;
    const element = [...ui.querySelectorAll<HTMLElement>(WINDOWS)].find((one) => one.contains(target));
    if (!element) return;
    if (order.at(-1) !== element) raise(element);
    if (event.button === 0 && target.closest("header") === element.querySelector(":scope > header") && !target.closest("button")) carry(element, event);
  }, true);
}
function carry(element: HTMLElement, { clientX, clientY, pointerId }: PointerEvent): void {
  const zoom = Number(element.style.zoom) || 1;
  const [fromX = 0, fromY = 0] = element.style.translate.split(" ").map(Number.parseFloat).map((size) => (Number.isFinite(size) ? size : 0));
  const box = element.getBoundingClientRect();
  const move = (event: PointerEvent): void => {
    if (event.pointerId !== pointerId) return;
    const [x, y] = heldIn(box, [event.clientX - clientX, event.clientY - clientY], { width: innerWidth, height: innerHeight });
    element.style.translate = `${fromX + x / zoom}px ${fromY + y / zoom}px`;
  };
  const stop = (event: PointerEvent): void => {
    if (event.pointerId !== pointerId) return;
    removeEventListener("pointermove", move);
    for (const end of ["pointerup", "pointercancel"] as const) removeEventListener(end, stop);
  };
  addEventListener("pointermove", move);
  for (const end of ["pointerup", "pointercancel"] as const) addEventListener(end, stop);
}
/** A smaller screen brings the moved windows back. */
addEventListener("resize", () => { for (const element of order) element.style.translate = ""; });
