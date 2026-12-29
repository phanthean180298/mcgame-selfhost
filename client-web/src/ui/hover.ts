/** What stands under the mouse, for every window: hint(element, tell) is all a window needs. The tip shows after a moment beside the mouse, as in the original; on a touch screen a long press shows it and the tap that ends it does nothing. Plain "title" texts are shown the same way, so they need no change. Elements with a long press of their own carry data-holds. */
import "./hover.css";
import { make } from "./dom.ts";
import { spotFor } from "./hoverSpot.ts";

export type Told = string | HTMLElement | undefined;
export type Tell = () => Told | Promise<Told>;
/** The original waits this long. */
const DELAY = 180;
const LONG_PRESS = 450;
/** A finger that moves farther scrolls. */
const STILL = 10;
const ROOM = 8;
const CHECK = 300;
const NAME = "hover-tip";

const hints = new WeakMap<Element, Tell>();
export function hint<Kind extends HTMLElement>(element: Kind, tell: Tell | string): Kind {
  hints.set(element, typeof tell === "string" ? () => tell : tell);
  return element;
}

/** The browser would show a title itself, so it moves over to the hints. Elements without words keep it as their name. */
function takeTitle(element: HTMLElement): void {
  const words = element.getAttribute("title");
  if (words === null) return;
  element.removeAttribute("title");
  if (!element.ariaLabel && !element.textContent?.trim()) element.ariaLabel = words;
  if (!hints.has(element) || element.dataset.titled !== undefined) { element.dataset.titled = ""; hint(element, words); }
}
function targetOf(from: EventTarget | null): HTMLElement | undefined {
  for (let one = from instanceof Element ? from : null; one; one = one.parentElement) {
    if (!(one instanceof HTMLElement)) continue;
    takeTitle(one);
    if (hints.has(one)) return one;
  }
  return undefined;
}

export function watchHover(): void {
  const tip = Object.assign(make("div", "hover-tip"), { id: NAME, role: "tooltip", hidden: true });
  document.body.append(tip);
  let current: HTMLElement | undefined;
  let [x, y, wait, press, check] = [0, 0, 0, 0, 0];
  let swallow = false;
  /** Titles that change while they are shown, such as the life of the character. */
  const changes = new MutationObserver(() => { if (current?.hasAttribute("title")) { takeTitle(current); if (!tip.hidden) show(current, false); } });

  const hide = (): void => {
    clearTimeout(wait);
    clearInterval(check);
    tip.hidden = true;
    current?.removeAttribute("aria-describedby");
  };
  const leave = (): void => { hide(); changes.disconnect(); current = undefined; };
  /** The chosen thing is explained beside its window already. */
  const isExplained = (element: HTMLElement, words: Told): boolean => typeof words !== "string" && element.ariaPressed === "true";
  function show(element: HTMLElement, touch: boolean): void {
    void Promise.resolve(hints.get(element)?.()).then((words) => {
      if (element !== current || !element.isConnected || !words || isExplained(element, words)) return;
      tip.classList.toggle("rich", typeof words !== "string");
      tip.replaceChildren(words);
      tip.hidden = false;
      element.setAttribute("aria-describedby", NAME);
      /** A long tip is made smaller until the screen holds it. */
      const size = Math.min(1, (innerHeight - ROOM) / tip.offsetHeight);
      tip.style.scale = String(size);
      const { left, top } = spotFor({ x, y }, { width: tip.offsetWidth * size, height: tip.offsetHeight * size }, { width: innerWidth, height: innerHeight }, touch);
      tip.style.translate = `${left}px ${top}px`;
      clearInterval(check);
      check = window.setInterval(() => { if (!element.isConnected || !element.checkVisibility()) leave(); }, CHECK);
    }).catch((error: unknown) => console.warn("A tip could not be shown.", error));
  }
  const enter = (element: HTMLElement | undefined): void => {
    if (element === current) return;
    leave();
    current = element;
    if (element) changes.observe(element, { attributeFilter: ["title"] });
  };

  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const element = targetOf(event.target);
    if (element === current) return;
    enter(element);
    if (element && event.buttons === 0 && document.documentElement.dataset.holding !== "thing") wait = window.setTimeout(() => show(element, false), DELAY);
  });
  document.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") { [x, y] = [event.clientX, event.clientY]; return; }
    if (press && Math.hypot(event.clientX - x, event.clientY - y) > STILL) { clearTimeout(press); press = 0; }
  }, { passive: true });
  /** A finger that is lifted leaves too, but its tip stays until the next touch. */
  document.documentElement.addEventListener("pointerleave", ({ pointerType }) => { if (pointerType === "mouse") leave(); });
  document.addEventListener("pointerdown", (event) => {
    [x, y, swallow] = [event.clientX, event.clientY, false];
    clearTimeout(press);
    press = 0;
    if (event.pointerType === "mouse") return hide();
    leave();
    const element = targetOf(event.target);
    if (!element || element.closest("[data-holds]")) return;
    press = window.setTimeout(() => { [press, swallow] = [0, true]; enter(element); show(element, true); }, LONG_PRESS);
  }, true);
  for (const end of ["pointerup", "pointercancel"] as const) document.addEventListener(end, () => { clearTimeout(press); press = 0; }, true);
  document.addEventListener("click", (event) => {
    if (!swallow) return;
    swallow = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  /** A long press must not open the menu of the browser instead. */
  document.addEventListener("contextmenu", (event) => { if (swallow || press) event.preventDefault(); }, true);
  /** With the keyboard the tip stands at the element. */
  document.addEventListener("focusin", ({ target }) => {
    if (!(target instanceof HTMLElement) || !target.matches(":focus-visible") || target.matches("input, textarea, select")) return;
    const element = targetOf(target);
    if (!element) return;
    const box = element.getBoundingClientRect();
    [x, y] = [box.right - 30, box.top];
    enter(element);
    show(element, false);
  });
  document.addEventListener("focusout", leave);
  document.addEventListener("keydown", ({ key }) => { if (key === "Escape") hide(); }, true);
  for (const away of ["scroll", "wheel", "dragstart"]) document.addEventListener(away, hide, { capture: true, passive: true });
  addEventListener("blur", leave);
}
