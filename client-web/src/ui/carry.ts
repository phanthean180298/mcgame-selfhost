/** The two ways of the original to work with things. A pressed thing hangs on the mouse until the next press puts it down: on an empty place, on a thing of the same kind or on another window. Two quick presses use it. A tool hangs on the mouse until the thing it is meant for is pressed. */
import "./carry.css";
import { make } from "./dom.ts";

/** The numbers of the original: the second press may come this late, and a thing is lifted this long after the first. */
const TWICE = 800;
const LIFT = 180;
const LEFT_BUTTON = 0;
/** The click follows the release at once. */
const CLICK_COMES = 50;

export interface Lifted { readonly place: number; readonly picture: string; readonly split?: boolean }
let last = { place: 0, at: 0, timer: 0 };
let putAway: (() => void) | undefined;
const mouse = { x: 0, y: 0 };
addEventListener("pointermove", ({ clientX, clientY }) => Object.assign(mouse, { x: clientX, y: clientY }), { capture: true, passive: true });
addEventListener("pointerdown", ({ clientX, clientY }) => Object.assign(mouse, { x: clientX, y: clientY }), { capture: true, passive: true });

/** Escape puts back what is held before any window hears it, so this listener stands first. */
addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !putAway) return;
  event.stopImmediatePropagation();
  letGo();
  last = { place: 0, at: 0, timer: 0 };
}, { capture: true });

/** Hangs a picture on the mouse. Only one thing hangs there at a time. */
function hang(picture: string, kind: string, signal: AbortSignal): void {
  const image = Object.assign(make("img", `on-mouse ${kind}`), { src: picture, alt: "" });
  const follow = (): void => { image.style.translate = `${mouse.x}px ${mouse.y}px`; };
  follow();
  document.body.append(image);
  document.documentElement.dataset.holding = kind;
  addEventListener("pointermove", follow, { passive: true, signal });
  signal.addEventListener("abort", () => { image.remove(); delete document.documentElement.dataset.holding; });
}
/** Lets go of what hangs on the mouse. Nothing is done with it. */
export function letGo(): void {
  clearTimeout(last.timer);
  putAway?.();
}
function begin(gone: () => void = () => undefined): AbortSignal {
  letGo();
  const end = new AbortController();
  putAway = () => { putAway = undefined; end.abort(); gone(); };
  const { signal } = end;
  addEventListener("blur", letGo, { signal });
  addEventListener("dragstart", letGo, { capture: true, signal });
  return signal;
}
/** The press that puts a thing down does nothing else. */
function swallowClick(): void {
  const end = new AbortController();
  addEventListener("click", (event) => { event.stopImmediatePropagation(); event.preventDefault(); end.abort(); }, { capture: true, signal: end.signal });
  setTimeout(() => end.abort(), CLICK_COMES);
}
const placeAt = (element: Element | null): number => Number(element?.closest<HTMLElement>("[data-place]")?.dataset.place ?? 0);

function lift({ place, picture, split = false }: Lifted): void {
  const signal = begin();
  hang(picture, "thing", signal);
  const put = (target: Element | null, shiftKey: boolean): void => {
    letGo();
    if (!target || placeAt(target) === place) return;
    const dataTransfer = new DataTransfer();
    dataTransfer.setData("text/plain", String(place));
    target.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer, shiftKey: shiftKey || split }));
  };
  addEventListener("pointerup", (event) => {
    const target = document.elementFromPoint(event.clientX, event.clientY);
    /** The second of two quick presses is left to the thing itself. */
    if (event.button === LEFT_BUTTON && placeAt(target) === place && performance.now() - last.at < TWICE) return letGo();
    swallowClick();
    if (event.button === LEFT_BUTTON) put(target, event.shiftKey); else letGo();
  }, { capture: true, signal });
  addEventListener("contextmenu", (event) => { event.preventDefault(); event.stopImmediatePropagation(); letGo(); }, { capture: true, signal });
  /** A press of a key has no pointer. */
  addEventListener("click", (event) => {
    if (event.detail > 0) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    put(event.target as Element, event.shiftKey);
  }, { capture: true, signal });
}
/** Every press of a thing that can be moved comes here. */
export function pressed(thing: Lifted, twice: () => void): void {
  const now = performance.now();
  clearTimeout(last.timer);
  if (last.place === thing.place && now - last.at < TWICE) {
    last = { place: 0, at: 0, timer: 0 };
    return twice();
  }
  last = { place: thing.place, at: now, timer: window.setTimeout(() => lift(thing), LIFT) };
}
/** Splitting lifts at once. */
export const liftToSplit = (thing: Omit<Lifted, "split">): void => lift({ ...thing, split: true });
/** Lets a thing be lifted with a press, or dragged with the button held down. */
export function dragged(element: HTMLElement, place: number): void {
  element.dataset.place = String(place);
  element.draggable = true;
  element.addEventListener("dragstart", (event) => { letGo(); event.dataTransfer?.setData("text/plain", String(place)); });
}
/** Gives the place of a thing that is put down here. */
export function takesDrops(element: HTMLElement, take: (from: number, event: DragEvent) => void): void {
  element.addEventListener("dragover", (event) => event.preventDefault());
  element.addEventListener("drop", (event) => {
    event.preventDefault();
    const from = Number(event.dataTransfer?.getData("text/plain"));
    if (from > 0) take(from, event);
  });
}
/** Pets are lifted like things. Their numbers stand far above those of the places, so no window for things takes one. */
const PETS_FROM = 1e12;
export const liftedPet = (id: number): number => PETS_FROM + id;
export function takesPets(element: HTMLElement, take: (id: number) => void): void {
  takesDrops(element, (from) => { if (from > PETS_FROM) take(from - PETS_FROM); });
}
/** Hangs a tool on the mouse. The next press anywhere uses it up. */
export function armTool(picture: string, gone: () => void): void {
  const signal = begin(gone);
  hang(picture, "tool", signal);
  setTimeout(() => { if (!signal.aborted) addEventListener("click", letGo, { signal }); }, 0);
}
